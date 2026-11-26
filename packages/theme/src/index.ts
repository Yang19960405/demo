import { tokens, designWidth } from '@store-ledger/design-tokens';
export { designWidth };
export const defaultTheme = {
  color: {
    page: tokens.color.white, text: tokens.color.appleBlack, secondary: tokens.color.neutral,
    action: tokens.color.orange, onAction: tokens.color.white, actionPressed: tokens.color.pressed,
    purchase: tokens.color.peach, sales: tokens.color.rose, expense: tokens.color.lavender,
    warning: tokens.color.warning, error: tokens.color.error, border: tokens.color.border,
    glass: tokens.color.glass, muted: tokens.color.muted,
    controlBorder: '#8E8E93', overlay: 'rgba(29,29,31,0.48)',
  },
  font: tokens.font, space: tokens.space, radius: tokens.radius,
  component: { buttonHeight: tokens.size.button, minTouchTarget: tokens.size.touchTarget, contentMaxWidth: tokens.size.contentMaxWidth, glassBlur: 12 },
  motion: tokens.motion,
} as const;
export interface Theme {
  color: Record<keyof typeof defaultTheme.color, string>;
  font: { hero: number; body: number; secondary: number; title: number; lineHeight: number; family: string };
  space: Record<keyof typeof defaultTheme.space, number>;
  radius: Record<keyof typeof defaultTheme.radius, number>;
  component: Record<keyof typeof defaultTheme.component, number>;
  motion: Record<keyof typeof defaultTheme.motion, number>;
}
export function createTheme(overrides: { [K in keyof Theme]?: Partial<Theme[K]> } = {}): Theme {
  return { color: { ...defaultTheme.color, ...overrides.color }, font: { ...defaultTheme.font, ...overrides.font },
    space: { ...defaultTheme.space, ...overrides.space }, radius: { ...defaultTheme.radius, ...overrides.radius },
    component: { ...defaultTheme.component, ...overrides.component }, motion: { ...defaultTheme.motion, ...overrides.motion } };
}
export { dimension, themeVariables } from './platform.js';
