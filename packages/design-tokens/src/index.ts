/** Logical dimensions use a 390-wide design canvas. Convert only in platform adapters. */
export const designWidth = 390;
export const tokens = {
  color: {
    white: '#FFFFFF', appleBlack: '#1D1D1F', neutral: '#6E6E73', orange: '#C2410C',
    peach: '#FFF1E8', rose: '#FCEFF3', lavender: '#F5F0FF',
    warning: '#9A430D', error: '#B42318', border: '#E5E5EA',
    glass: 'rgba(255,255,255,0.92)', pressed: '#9A3412', muted: '#F5F5F7',
  },
  font: { hero: 26, body: 16, secondary: 14, title: 21, lineHeight: 1.6,
    family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif' },
  space: { small: 8, medium: 12, regular: 16, large: 24, section: 32 },
  radius: { card: 16, input: 10 },
  size: { button: 54, touchTarget: 48, contentMaxWidth: 480 },
  motion: { press: 100 },
} as const;
