import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { ApiSuccess, HealthStatus, ReadinessStatus } from '@store-ledger/contracts';
import { mkdir,writeFile,unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG } from './config.js';
import type { AppConfig } from './config.js';
import { Res } from '@nestjs/common';
import { DATABASE_CHECK } from './database.js';
import type { DatabaseCheck } from './database.js';

interface ResponseContext { locals: { requestId: string } }
@Controller('health')
export class HealthController {
  constructor(@Inject(DATABASE_CHECK) private readonly check: DatabaseCheck,@Inject(APP_CONFIG)private readonly config:AppConfig) {}
  @Get('live')
  live(@Res({ passthrough: true }) response: ResponseContext): ApiSuccess<HealthStatus> {
    return { data: { status: 'ok' }, meta: { requestId: response.locals.requestId } };
  }
  @Get('ready')
  async ready(@Res({ passthrough: true }) response: ResponseContext): Promise<ApiSuccess<ReadinessStatus>> {
    let probe:string|undefined;
    try { await this.check();await mkdir(this.config.fileStorageRoot,{recursive:true,mode:0o700});probe=join(this.config.fileStorageRoot,'.health-'+randomUUID());await writeFile(probe,'ok',{flag:'wx',mode:0o600});await unlink(probe);probe=undefined; }
    catch { if(probe)await unlink(probe).catch(()=>{});throw new ServiceUnavailableException(); }
    return { data: { status: 'ready' }, meta: { requestId: response.locals.requestId } };
  }
}
