import type { TokenPair, AuthContext, LoginResult, AuthConfiguration, LoginRequest, PasswordLogin } from '@store-ledger/contracts';
export class ApiError extends Error { constructor(readonly code: string, message: string) { super(message); } }
export interface AuthTransport {
  read(): unknown; write(tokens: TokenPair): void; clear(): void;
  send<T>(path: string, method: 'GET' | 'POST' | 'PATCH', body?: object, token?: string): Promise<T>;
}
export function createAuthClient(transport: AuthTransport) {
  const send = transport.send;
  let refreshFlight: { generation: number; promise: Promise<void> } | undefined;
  let authGeneration = 0;
function credentials(): TokenPair | null {
  const value: unknown = transport.read();
  if (typeof value !== 'object' || value === null) return null;
  const record = value as TokenPair;
  if (typeof record.accessToken !== 'string' || typeof record.refreshToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(record.accessToken) || !/^[A-Za-z0-9_-]{43}$/.test(record.refreshToken)) return null;
  return record;
}
function save(tokens: TokenPair) { transport.write(tokens); }
function forgetCredentials() { authGeneration++; transport.clear(); }
async function refresh(): Promise<void> {
  const current = credentials();
  if (!current) throw new ApiError('AUTH_UNAUTHENTICATED', '请重新登录');
  const generation = authGeneration;
  try {
    const next = await send<TokenPair>('/auth/refresh', 'POST', { refreshToken: current.refreshToken });
    if (generation !== authGeneration) throw new ApiError('AUTH_UNAUTHENTICATED', '登录状态已变化，请重试');
    save(next);
  }
  catch (error) {
    if (generation === authGeneration && error instanceof ApiError && ['AUTH_UNAUTHENTICATED', 'AUTH_SESSION_REVOKED'].includes(error.code)) forgetCredentials();
    throw error;
  }
}
async function authorizedOperation<T>(operation: (token: string) => Promise<T>): Promise<T> {
  const current = credentials();
  if (!current) throw new ApiError('AUTH_UNAUTHENTICATED', '请先登录');
  const generation = authGeneration;
  const stateChanged = () => new ApiError('AUTH_STATE_CHANGED', '账号状态已变化，请重新操作');
  try {
    const result = await operation(current.accessToken);
    if (generation !== authGeneration) throw stateChanged();
    return result;
  }
  catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (generation !== authGeneration) throw stateChanged();
    if (error.code === 'AUTH_SESSION_REVOKED') { forgetCredentials(); throw error; }
    if (error.code !== 'AUTH_UNAUTHENTICATED') throw error;
    if (credentials()?.accessToken === current.accessToken) {
      if (!refreshFlight || refreshFlight.generation !== generation) {
        const flight = { generation, promise: Promise.resolve() as Promise<void> };
        flight.promise = refresh().finally(() => { if (refreshFlight === flight) refreshFlight = undefined; });
        refreshFlight = flight;
      }
      await refreshFlight.promise;
    }
    const next = credentials();
    if (generation !== authGeneration) throw stateChanged();
    if (!next) throw new ApiError('AUTH_UNAUTHENTICATED', '请重新登录');
    try { const result = await operation(next.accessToken); if (generation !== authGeneration) throw stateChanged(); return result; }
    catch (again) { if (generation === authGeneration && again instanceof ApiError && ['AUTH_UNAUTHENTICATED', 'AUTH_SESSION_REVOKED'].includes(again.code)) forgetCredentials(); throw again; }
  }
}
const authorized = <T>(path: string, method: 'GET' | 'POST' | 'PATCH', body?: object) => authorizedOperation<T>(token => send<T>(path, method, body, token));
async function signIn(path: string, input: object) {
    const generation = authGeneration;
    const result = await send<LoginResult>(path, 'POST', input);
    if (generation !== authGeneration) {
      await send('/auth/logout', 'POST', { refreshToken: result.tokens.refreshToken }, result.tokens.accessToken).catch(() => {});
      throw new ApiError('AUTH_STATE_CHANGED', '账号状态已变化，请重新操作');
    }
    authGeneration++; save(result.tokens); return result.context;
  }
const authApi = {
  configuration: () => send<AuthConfiguration>('/auth/config', 'GET'),
  async login(input: LoginRequest) { return signIn('/auth/wechat/login', input); },
  async passwordLogin(input: PasswordLogin) { return signIn('/auth/password/login', input); },
  me: () => authorized<AuthContext>('/auth/me', 'GET'),
  join: (invitationCode: string) => authorized<AuthContext>('/auth/join', 'POST', { invitationCode }),
  async logout() {
    const generation = authGeneration;
    const current = credentials();
    if (current) await send('/auth/logout', 'POST', { refreshToken: current.refreshToken }, current.accessToken);
    if (generation !== authGeneration) throw new ApiError('AUTH_STATE_CHANGED', '账号状态已变化，请重新操作');
    forgetCredentials();
  },
};

return { authApi, credentials, forgetCredentials, authorizedRequest: authorized, authorizedOperation, sessionGeneration: () => authGeneration };
}
