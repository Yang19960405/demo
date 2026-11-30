import { randomUUID } from 'node:crypto';
import { Catch, HttpException, HttpStatus } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter, INestApplication } from '@nestjs/common';
import { API_PREFIX, errorCodes } from '@store-ledger/contracts';
import type { ApiFailure } from '@store-ledger/contracts';
import type { AppConfig } from './config.js';
import { AuthError } from './modules/auth/error.js';

// The edge always issues the request ID; arbitrary user headers never enter logs or responses.
type HttpRequest = { method: string;path:string;route?:{path?:string} };
type HttpResponse = {
  locals: { requestId?: string };statusCode:number;on(event:string,cb:()=>void):void; setHeader(name: string, value: string): void;
  status(code: number): HttpResponse; json(body: ApiFailure): void;
};
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<HttpResponse>();
    const proposed = exception instanceof HttpException ? exception.getStatus() : 500;
    const status = proposed >= 400 && proposed <= 599 ? proposed : 500;
    const detail = exception instanceof AuthError
      ? { code: exception.code, message: exception.message, retryable: status === 429 || status >= 500, ...(exception.fields ? { fields: exception.fields } : {}) }
      : status === HttpStatus.NOT_FOUND
      ? { code: errorCodes.notFound, message: '没有找到这个内容', retryable: false }
      : status === HttpStatus.PAYLOAD_TOO_LARGE
        ? { code: errorCodes.payloadTooLarge, message: '请求内容过大，请减少内容后重试', retryable: false }
      : status === HttpStatus.BAD_REQUEST || status === HttpStatus.UNPROCESSABLE_ENTITY
        ? { code: errorCodes.invalidInput, message: '请求格式不正确，请检查后重试', retryable: false }
        : status === HttpStatus.SERVICE_UNAVAILABLE
          ? { code: errorCodes.dependencyUnavailable, message: '服务暂时不可用，请稍后重试', retryable: true }
          : { code: errorCodes.internal, message: '暂时未能完成，请稍后重试', retryable: status >= 500 };
    if (exception instanceof AuthError && exception.retryAfter) response.setHeader('Retry-After', String(exception.retryAfter));
    response.status(status).json({ error: detail, meta: { requestId: response.locals.requestId ?? randomUUID() } });
  }
}
export function configureHttp(app: INestApplication,config:AppConfig): void {
  app.setGlobalPrefix(API_PREFIX.slice(1));
  app.use((request: HttpRequest, response: HttpResponse, next: () => void) => {
    response.locals.requestId = randomUUID();
    response.setHeader('X-Request-Id', response.locals.requestId);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const started=performance.now();if(config.accessLogs)response.on('finish',()=>console.info(JSON.stringify({event:'http',requestId:response.locals.requestId,method:request.method,route:request.route?.path??'unmatched',status:response.statusCode,durationMs:Math.round(performance.now()-started)})));
    if(config.maintenance&&!['/api/v1/health/live','/api/v1/health/ready','/api/v1/health/version'].includes(request.path)){response.status(503).json({error:{code:errorCodes.dependencyUnavailable,message:'系统正在维护，已填写内容会保留，请稍后重试',retryable:true},meta:{requestId:response.locals.requestId!}});return;}
    next();
  });
  app.useGlobalFilters(new ApiExceptionFilter());
}
