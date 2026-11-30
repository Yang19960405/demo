import type { CreatePasswordAccount, PasswordAccount } from '@store-ledger/contracts';
import { authorizedRequest } from './api';
export const passwordApi = {
  profile: () => authorizedRequest<{ username: string | null }>('/auth/password/profile', 'GET'),
  change: (currentPassword: string, newPassword: string) => authorizedRequest('/auth/password/change', 'POST', { currentPassword, newPassword }),
  create: (orgId: string, input: CreatePasswordAccount) => authorizedRequest<PasswordAccount>(`/orgs/${orgId}/password-accounts`, 'POST', input),
  member: (orgId: string, id: string) => authorizedRequest<{ username: string | null; canReset: boolean }>(`/orgs/${orgId}/members/${id}/password`, 'GET'),
  reset: (orgId: string, id: string, newPassword: string, username?: string) => authorizedRequest(`/orgs/${orgId}/members/${id}/password`, 'POST', { newPassword, ...(username ? { username } : {}) }),
};
