import type { AccessContext, AccessMembership, StoreAccess } from '@store-ledger/contracts';
import { accessApi, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import Browser from '../../platform/browser';
export async function selectedCatalogStore(context: AccessContext, org: AccessMembership | null, write = false): Promise<StoreAccess> {
  const selected = workspace.selection(context.user.id);
  if (!org || !selected || selected.orgId !== org.orgId) throw new ApiError('ACCESS_DENIED', '请先选择要操作的门店');
  const scope = await accessApi.storeContext(selected.orgId, selected.storeId);
  if (write && !scope.store.actions.includes('configure')) throw new ApiError('ACCESS_DENIED', '当前没有维护资料的权限，请联系负责人');
  return scope;
}
export const catalogNavigate = (page: string, orgId: string, kind?: string, id?: string) => void Browser.navigateTo({ url: `/pages/${page}/index?orgId=${encodeURIComponent(orgId)}${kind ? '&kind=' + encodeURIComponent(kind) : ''}${id ? '&id=' + encodeURIComponent(id) : ''}` });
