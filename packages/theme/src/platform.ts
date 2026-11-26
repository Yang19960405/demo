import type { Theme } from './index.js';
import { designWidth } from '@store-ledger/design-tokens';
export function dimension(value: number, platform: 'weapp' | 'h5'): string {
  if (!Number.isFinite(value) || value < 0) throw new Error('Theme dimension must be a nonnegative logical number');
  return platform === 'weapp' ? `${Number((value * 750 / designWidth).toFixed(5))}rpx` : `${Number((value / 16).toFixed(5))}rem`;
}
export function themeVariables(theme: Theme, platform: 'weapp' | 'h5'): Record<string, string> {
  const vars: Record<string, string> = {}, length = (value: number) => dimension(value, platform);
  for (const [key, value] of Object.entries(theme.color)) vars['color-' + key] = value;
  for (const [key, value] of Object.entries(theme.space)) vars['space-' + key] = length(value);
  for (const [key, value] of Object.entries(theme.radius)) vars['radius-' + key] = length(value);
  for (const key of ['body', 'secondary', 'title', 'hero'] as const) vars['font-' + key] = length(theme.font[key]);
  Object.assign(vars, { 'font-family': theme.font.family, 'line-height': String(theme.font.lineHeight),
    'button-height': length(theme.component.buttonHeight), 'touch-target': length(theme.component.minTouchTarget),
    'content-max-width': length(theme.component.contentMaxWidth), 'motion-press': theme.motion.press + 'ms',
    'control-background': theme.color.page, 'control-text': theme.color.text, 'control-border': theme.color.controlBorder,
    'control-focus': theme.color.action, 'control-error': theme.color.error, 'control-disabled': theme.color.muted,
    'control-radius': length(theme.radius.input), 'card-radius': length(theme.radius.card), 'card-blur': length(theme.component.glassBlur),
    'sheet-surface': theme.color.page, 'sheet-overlay': theme.color.overlay, 'sheet-radius': length(theme.radius.card),
    'button-primary-background-color': theme.color.action, 'button-primary-border-color': theme.color.action,
    'button-primary-color': theme.color.onAction, 'button-default-color': theme.color.text,
    'button-default-height': length(theme.component.buttonHeight), 'button-default-font-size': length(theme.font.body),
    'button-border-radius': length(theme.radius.input), 'popup-background-color': theme.color.page,
    'popup-round-border-radius': length(theme.radius.card), 'overlay-background-color': theme.color.overlay,
  });
  return vars;
}
