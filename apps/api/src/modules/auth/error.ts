import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@store-ledger/contracts';
export class AuthError extends HttpException {
  constructor(readonly code: ErrorCode, status: number, message: string, readonly fields?: { path: string; message: string }[], readonly retryAfter?: number) {
    super(message, status);
  }
}
