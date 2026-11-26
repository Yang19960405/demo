import { useEffect, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import type { CatalogBase, CategoryRecord, FieldRecord, ItemRecord, StoreAccess, SupplierRecord, UnitRecord } from '@store-ledger/contracts';
import { categoryInputSchema, categoryUpdateSchema, fieldInputSchema, fieldUpdateSchema, itemInputSchema, itemUpdateSchema, supplierInputSchema, supplierUpdateSchema, unitInputSchema, unitUpdateSchema } from '@store-ledger/contracts';
import { Page, Button, Consent, StatusChoices, useAccessPage, useOperation } from '../../features/stores/shared';
import { selectedCatalogStore } from '../../features/catalog/shared';
import { allCatalog, catalogApi, catalogLabels, isCatalogKind } from '../../services/catalog';
import { operationId, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import { confirmAction } from '../../services/confirmation';
import TextField from '../../components/fields/text-field';
import DecimalInput from '../../components/fields/decimal-input';
import Card from '../../components/card';
import SelectionPanel from '../../components/selection-panel';
type Form = { userId: string; storeId: string; requestId: string; version: number; name: string; status: 'ACTIVE' | 'DISABLED'; contactName: string; phone: string; note: string; parentId: string | null; documentType: 'PURCHASE' | 'SALES' | 'EXPENSE'; valueType: 'TEXT' | 'NUMBER' | 'DATE' | 'CHOICE'; required: boolean; sortOrder: string; choices: string; baseUnitId: string; referencePrice: string; units: { unitId: string; factor: string }[] };
type Model = CatalogBase | ItemRecord | SupplierRecord | CategoryRecord | FieldRecord;
type Data = { scope: StoreAccess; record: Model | null; units: UnitRecord[]; categories: CategoryRecord[] };
const types = { TEXT: '简短文字', NUMBER: '数字', DATE: '日期', CHOICE: '单选' }, documentTypes = { PURCHASE: '买货记录', SALES: '售卖记录', EXPENSE: '花销记录' };
export default function CatalogEditPage() {
  const { orgId, kind, id } = useRouter().params;
  const page = useAccessPage<Data>(orgId, true, async (context, org) => {
    if (!isCatalogKind(kind)) throw new ApiError('INPUT_VALIDATION_FAILED', '请选择正确的资料类型');
    const scope = await selectedCatalogStore(context, org, true);
    const [record, units, categories] = await Promise.all([id ? catalogApi.get<Model>(scope.orgId, scope.store.id, kind, id) : null,
      kind === 'MATERIAL' || kind === 'PRODUCT' ? allCatalog<UnitRecord>(scope.orgId, scope.store.id, 'units') : [],
      kind === 'categories' ? allCatalog<CategoryRecord>(scope.orgId, scope.store.id, 'categories') : []]);
    return { scope, record, units, categories };
  });
  const [form, setForm] = useState<Form | null>(null), [picker, setPicker] = useState<'base' | 'conversion' | 'parent' | 'type' | 'document' | null>(null), [newUnit, setNewUnit] = useState(''), [newUnitKey, setNewUnitKey] = useState(operationId), [showUnit, setShowUnit] = useState(false), [saved, setSaved] = useState('');
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError), item = kind === 'MATERIAL' || kind === 'PRODUCT';
  const scope = state ? { userId: state.context.user.id, orgId: state.data.scope.orgId, storeId: state.data.scope.store.id } : null, draftKind = 'catalog:' + kind + ':' + (id ?? '__new__');
  useEffect(() => {
    if (!state || !scope) return;
    const record = state.data.record, product = record && 'baseUnitId' in record ? record as ItemRecord : null, supplier = record && 'contact' in record ? record as SupplierRecord : null, field = record && 'documentType' in record ? record as FieldRecord : null;
    const value: Form = { userId: scope.userId, storeId: scope.storeId, requestId: operationId(), version: record?.version ?? 1, name: record?.name ?? '', status: record?.status ?? 'ACTIVE', contactName: supplier?.contact?.name ?? '', phone: supplier?.contact?.phone ?? '', note: supplier?.note ?? '',
      parentId: record && 'parentId' in record ? record.parentId as string | null : null, documentType: field?.documentType ?? 'PURCHASE', valueType: field?.valueType ?? 'TEXT', required: field?.required ?? false, sortOrder: String(field?.sortOrder ?? 0), choices: field?.choices.join('，') ?? '',
      baseUnitId: product?.baseUnitId ?? '', referencePrice: product?.referencePrice ?? '', units: product?.units.map(u => ({ unitId: u.unitId, factor: u.factor })) ?? [] };
    const draft = workspace.draft<Form>(scope, draftKind);
    const valid = draft && draft.userId === scope.userId && draft.storeId === scope.storeId && draft.version === value.version && ['name','requestId','contactName','phone','note','documentType','valueType','sortOrder','choices','baseUnitId','referencePrice'].every(key => typeof draft[key as keyof Form] === 'string') && typeof draft.required === 'boolean' && ['ACTIVE','DISABLED'].includes(draft.status) && ['TEXT','NUMBER','DATE','CHOICE'].includes(draft.valueType) && ['PURCHASE','SALES','EXPENSE'].includes(draft.documentType) && Array.isArray(draft.units) && draft.units.every(u => typeof u.unitId === 'string' && typeof u.factor === 'string');
    setForm(valid ? draft : value);
  }, [state]);
  function change(changes: Partial<Form>) { if (!form || !scope || operation.busy) return; const value = { ...form, ...changes }; setForm(value); setSaved(''); workspace.saveDraft(scope, draftKind, value); }
  async function addUnit() {
    if (!state || !newUnit.trim()) return;
    const result = await operation.run(() => catalogApi.save<UnitRecord>(state.data.scope.orgId, state.data.scope.store.id, 'units', { name: newUnit.trim(), requestId: newUnitKey }));
    if (!result) return; page.updateData({ ...state.data, units: [...state.data.units, result] }); setNewUnit(''); setNewUnitKey(operationId()); setShowUnit(false);
    if (form && !form.baseUnitId) change({ baseUnitId: result.id, units: [{ unitId: result.id, factor: '1' }] });
  }
  async function save() {
    if (!state || !form || !scope || !isCatalogKind(kind)) return;
    const flags = id ? { version: form.version, status: form.status } : { requestId: form.requestId };
    const payload = kind === 'units' ? { name: form.name, ...flags } : kind === 'suppliers' ? { name: form.name, contactName: form.contactName, phone: form.phone, note: form.note, ...flags } : kind === 'categories' ? { name: form.name, parentId: form.parentId, ...flags } : kind === 'fields' ? { name: form.name, documentType: form.documentType, valueType: form.valueType, required: form.required, sortOrder: /^\d{1,3}$/.test(form.sortOrder) ? Number(form.sortOrder) : -1, choices: form.valueType === 'CHOICE' ? form.choices.split(/[,，\n]/).map(v => v.trim()).filter(Boolean) : [], ...flags } : { kind, name: form.name, baseUnitId: form.baseUnitId, referencePrice: form.referencePrice.trim() || null, units: form.units, ...flags };
    const schema = kind === 'units' ? id ? unitUpdateSchema : unitInputSchema : kind === 'suppliers' ? id ? supplierUpdateSchema : supplierInputSchema : kind === 'categories' ? id ? categoryUpdateSchema : categoryInputSchema : kind === 'fields' ? id ? fieldUpdateSchema : fieldInputSchema : id ? itemUpdateSchema : itemInputSchema;
    const result = schema.safeParse(payload); if (!result.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请检查名称、单位和必填内容；小数最多8位')); return; }
    if (state.data.record?.status === 'ACTIVE' && form.status === 'DISABLED' && !await confirmAction({ title: '停用这项资料？', content: '历史记录保留，新的录入将不能再选择它。', confirmText: '确认停用', cancelText: '继续编辑' })) return;
    const record = await operation.run(() => catalogApi.save<Model>(state.data.scope.orgId, state.data.scope.store.id, kind, result.data, id));
    if (!record) return; workspace.clearDraft(scope, draftKind); setSaved('资料已保存');
    if (!id) void Taro.redirectTo({ url: `/pages/catalog-edit/index?orgId=${state.data.scope.orgId}&kind=${kind}&id=${record.id}` });
    else page.updateData({ ...state.data, record });
  }
  function reload() { if (scope) workspace.clearDraft(scope, draftKind); setForm(null); setSaved(''); void page.reload(); }
  const unitName = (unitId: string) => state?.data.units.find(u => u.id === unitId)?.name ?? '单位';
  const options = picker === 'type' ? Object.entries(types).map(([value, label]) => ({ id: value, label })) : picker === 'document' ? Object.entries(documentTypes).map(([value, label]) => ({ id: value, label })) : picker === 'parent' ? [{ id: 'NONE', label: '不放入大类，作为一级分类' }, ...(state?.data.categories.filter(c => c.parentId === null && c.id !== id && c.status === 'ACTIVE').map(c => ({ id: c.id, label: c.name })) ?? [])] : state?.data.units.filter(u => u.status === 'ACTIVE' && (picker !== 'conversion' || !form?.units.some(v => v.unitId === u.id))).map(u => ({ id: u.id, label: u.name })) ?? [];
  return <Page title={(id ? '编辑' : '新增') + (isCatalogKind(kind) ? catalogLabels[kind] : '资料')} loading={page.loading} error={page.error} reload={reload}>{state && form && form.userId === state.context.user.id && form.storeId === state.data.scope.store.id && <>
    <TextField label='名称（必填）' value={form.name} onChange={name => change({ name })} placeholder='填写容易辨认的名称' max={kind === 'units' ? 20 : kind === 'fields' || kind === 'categories' ? 60 : 100} disabled={operation.busy} />
    {item && <><Card title='基本单位' description={form.baseUnitId ? unitName(form.baseUnitId) + (id ? ' · 保持不变' : '') : '点击选择，例如千克、个、份'} {...(!id ? { onClick: () => setPicker('base') } : {})} />
      <DecimalInput label='参考单价（选填）' unit={'元/' + unitName(form.baseUnitId)} value={form.referencePrice} onChange={referencePrice => change({ referencePrice })} scale={8} placeholder='可以留空' disabled={operation.busy} />
      <Text className='ui-field__hint'>换算由你明确填写，例如1斤等于0.5千克；不同重量的“箱”分别设置。</Text>
      {form.units.filter(u => u.unitId !== form.baseUnitId).map(unit => <View key={unit.unitId} className='auth-page__card'><DecimalInput label={`1${unitName(unit.unitId)}等于多少${unitName(form.baseUnitId)}`} value={unit.factor} onChange={factor => change({ units: form.units.map(u => u.unitId === unit.unitId ? { ...u, factor } : u) })} scale={8} disabled={operation.busy} /><Button className='auth-page__link' disabled={operation.busy} onClick={() => change({ units: form.units.filter(u => u.unitId !== unit.unitId) })}>移除这个换算</Button></View>)}
      <Button className='auth-page__link' disabled={!form.baseUnitId || operation.busy} onClick={() => setPicker('conversion')}>添加采购单位换算</Button>
      <Button className='auth-page__link' onClick={() => setShowUnit(!showUnit)}>新增一个单位</Button>
      {(showUnit || !state.data.units.length) && <View className='auth-page__card'><TextField label='新单位名称' value={newUnit} onChange={value => { setNewUnit(value); setNewUnitKey(operationId()); }} placeholder='例如：千克、斤、个' max={20} disabled={operation.busy} /><Button className='auth-page__action' disabled={operation.busy || !newUnit.trim()} onClick={() => void addUnit()}>保存这个单位</Button></View>}
    </>}
    {kind === 'suppliers' && <><TextField label='联系人（选填）' value={form.contactName} onChange={contactName => change({ contactName })} max={80} disabled={operation.busy} /><TextField label='联系电话（选填）' value={form.phone} onChange={phone => change({ phone })} max={40} disabled={operation.busy} /><TextField label='备注（选填）' value={form.note} onChange={note => change({ note })} max={500} disabled={operation.busy} /><Text className='ui-field__hint'>联系方式只向有录入或对账权限的成员展示。</Text></>}
    {kind === 'categories' && <Card title='放在哪个大类？' description={state.data.categories.find(c => c.id === form.parentId)?.name ?? '作为一级分类'} onClick={() => setPicker('parent')} />}
    {kind === 'fields' && <><Card title='为哪种记录增加？' description={documentTypes[form.documentType]} {...(!id ? { onClick: () => setPicker('document') } : {})} /><Card title='填写类型' description={types[form.valueType]} onClick={() => setPicker('type')} /><Consent checked={form.required} disabled={operation.busy} onChange={required => change({ required })}><Text>这一项必须填</Text></Consent><TextField label='显示顺序' value={form.sortOrder} onChange={sortOrder => change({ sortOrder })} max={3} disabled={operation.busy} />{form.valueType === 'CHOICE' && <TextField label='选项，用逗号隔开' value={form.choices} onChange={choices => change({ choices })} max={1000} placeholder='例如：完好，需检查' disabled={operation.busy} />}<Text className='ui-field__hint'>补充内容用于说明，不参与成本或利润计算；旧记录保留原字段版本。</Text></>}
    {id && <StatusChoices value={form.status} onChange={status => change({ status })} disabled={operation.busy} />}
    {saved && <Text className='access-page__success' aria-live='polite'>{saved}</Text>}
    <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>{operation.busy ? '正在保存…' : '保存资料'}</Button>
    <SelectionPanel open={Boolean(picker)} title={picker === 'type' ? '选择填写类型' : picker === 'document' ? '选择记录类型' : picker === 'parent' ? '选择大类' : '选择单位'} options={options} value={picker === 'type' ? form.valueType : picker === 'document' ? form.documentType : picker === 'parent' ? form.parentId ?? 'NONE' : picker === 'base' ? form.baseUnitId || null : null} onClose={() => setPicker(null)} onConfirm={value => {
      if (picker === 'base') { if (form.units.length > 1) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请先移除其他单位换算，再改变基本单位')); setPicker(null); return; } change({ baseUnitId: value, units: [{ unitId: value, factor: '1' }] }); }
      else if (picker === 'conversion') change({ units: [...form.units, { unitId: value, factor: '' }] });
      else if (picker === 'parent') change({ parentId: value === 'NONE' ? null : value }); else if (picker === 'type') change({ valueType: value as Form['valueType'] }); else if (picker === 'document') change({ documentType: value as Form['documentType'] }); setPicker(null);
    }} />
  </>}</Page>;
}
