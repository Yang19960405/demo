/** Transport contracts only: never export database or framework internals. */
export * from './auth.js';
export * from './access.js';
export * from './catalog.js';
export * from './documents.js';
export * from './inventory.js';
export const API_PREFIX = '/api/v1';
export interface ResponseMeta { requestId: string }
export interface ApiSuccess<T> { data: T; meta: ResponseMeta }
export const errorCodes = {
  notFound: 'RESOURCE_NOT_FOUND', invalidInput: 'INPUT_VALIDATION_FAILED',
  dependencyUnavailable: 'DEPENDENCY_UNAVAILABLE', internal: 'INTERNAL_ERROR',
  payloadTooLarge: 'REQUEST_TOO_LARGE',
  unauthenticated: 'AUTH_UNAUTHENTICATED', forbidden: 'AUTH_FORBIDDEN', revoked: 'AUTH_SESSION_REVOKED',
  invalidCredentials: 'AUTH_INVALID_CREDENTIALS', usernameUnavailable: 'USERNAME_UNAVAILABLE',
  authNotConfigured: 'AUTH_NOT_CONFIGURED', invalidCode: 'AUTH_INVALID_CODE',
  wechatUnavailable: 'AUTH_WECHAT_UNAVAILABLE', consentRequired: 'CONSENT_REQUIRED',
  consentChanged: 'CONSENT_VERSION_CHANGED', invitationInvalid: 'INVITATION_INVALID',
  invitationExpired: 'INVITATION_EXPIRED', rateLimited: 'RATE_LIMITED',
  accessDenied: 'ACCESS_DENIED', versionConflict: 'VERSION_CONFLICT',
  idempotencyConflict: 'IDEMPOTENCY_CONFLICT', protectedMembership: 'MEMBERSHIP_PROTECTED',
  configurationConflict: 'CONFIGURATION_CONFLICT', ruleOverlap: 'RULE_OVERLAP',
  expenseConflict:'EXPENSE_CONFLICT', salesSource:'SALES_SOURCE_CONFLICT', refundLimit:'REFUND_LIMIT_EXCEEDED', feeMissing:'FEE_RULE_MISSING', documentState: 'DOCUMENT_STATE_CONFLICT', periodClosed: 'PERIOD_CLOSED', stockInsufficient: 'STOCK_INSUFFICIENT', historicalStock: 'STOCK_HISTORY_CONFLICT', fileInvalid: 'FILE_INVALID', exportExpired:'EXPORT_EXPIRED',
} as const;
export type ErrorCode = typeof errorCodes[keyof typeof errorCodes];
export interface ApiFailure {
  error: { code: ErrorCode; message: string; retryable: boolean; fields?: { path: string; message: string }[] };
  meta: ResponseMeta;
}
export interface BuildVersionStatus { sha: string | null }
export interface HealthStatus { status: 'ok' }
export interface ReadinessStatus { status: 'ready' }
export function isHealthResponse(value: unknown): value is ApiSuccess<HealthStatus> {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { data?: { status?: unknown }; meta?: { requestId?: unknown } };
  return candidate.data?.status === 'ok' && typeof candidate.meta?.requestId === 'string';
}

export * from './sales.js';

export * from './expenses.js';
export * from './finance.js';
export * from './closing.js';
export * from './reports.js';
export * from './exports.js';

export * from './password.js';
