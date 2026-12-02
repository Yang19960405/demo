import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { defaultTheme, createTheme, dimension, themeVariables } from '../../packages/theme/dist/index.js';

test('theme generation creates its output directories in a clean checkout', async () => {
  await mkdir('apps/miniapp/.cache', { recursive: true });
  const root = await mkdtemp('apps/miniapp/.cache/theme-clean-');
  try {
    await mkdir(root + '/scripts');
    await copyFile('apps/miniapp/scripts/generate-theme.mjs', root + '/scripts/generate-theme.mjs');
    execFileSync('node', [root + '/scripts/generate-theme.mjs']);
    assert.equal(JSON.parse(await readFile(root + '/config/theme.generated.json', 'utf8')).designWidth, 390);
    assert.ok((await readFile(root + '/src/styles/theme/generated.h5.scss', 'utf8')).includes(':root'));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('platform theme converts logical dimensions once and maps native navigation', async () => {
  execFileSync('node', ['apps/miniapp/scripts/generate-theme.mjs']);
  const css = await readFile('apps/miniapp/src/styles/theme/generated.scss', 'utf8');
  assert.ok(css.includes('--button-height: 103.84615rpx'));
  assert.ok(css.includes('--font-body: 30.76923rpx'));
  assert.ok(css.includes(`--color-action: ${defaultTheme.color.action}`));
  assert.ok(!/\dpx/.test(css));
  const navigation = await readFile('apps/miniapp/src/styles/theme/navigation.ts', 'utf8');
  assert.ok(navigation.includes(defaultTheme.color.page));
  const web = await readFile('apps/miniapp/src/styles/theme/generated.h5.scss', 'utf8');
  assert.ok(web.includes('--font-body: 1rem'));
  assert.ok(web.includes('--button-height: 3.375rem'));
  assert.ok(web.includes(`--color-action: ${defaultTheme.color.action}`));
  assert.ok(!web.includes('rpx'));
});
test('workspace boundaries remain platform independent', async () => {
  for (const name of ['theme', 'design-tokens', 'contracts']) {
    const pkg = JSON.parse(await readFile(`packages/${name}/package.json`, 'utf8'));
    for (const dependency of Object.keys(pkg.dependencies ?? {})) {
      const platformOrApp = /^(?:@tarojs\/|@nestjs\/|@prisma\/|react(?:-dom)?$|@store-ledger\/(?:api|miniapp)$)/;
      assert.ok(!platformOrApp.test(dependency), `${name} contains platform or app dependency: ${dependency}`);
    }
  }
});
test('one theme override reaches controls, cards, sheet and native Vant mappings without mutating default', () => {
  const changed = createTheme({ color: { action: '#8C2D12' }, radius: { card: 20, input: 14 } });
  const values = themeVariables(changed, 'h5');
  assert.equal(values['control-focus'], '#8C2D12'); assert.equal(values['button-primary-background-color'], '#8C2D12');
  assert.equal(values['control-radius'], '0.875rem'); assert.equal(values['card-radius'], '1.25rem'); assert.equal(values['sheet-radius'], '1.25rem');
  assert.equal(defaultTheme.color.action, '#C2410C'); assert.equal(themeVariables(defaultTheme, 'weapp')['button-default-height'], '103.84615rpx');
  assert.throws(() => dimension(Number.NaN, 'weapp')); assert.throws(() => dimension(-1, 'h5'));
});
