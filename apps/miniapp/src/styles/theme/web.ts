import { createTheme, themeVariables } from '@store-ledger/theme';

// All browser density decisions live here; domain screens consume semantic tokens.
export const webTheme = createTheme({
  font: { body: 15, secondary: 13, title: 19, hero: 30, lineHeight: 1.5 },
  space: { small: 8, medium: 12, regular: 16, large: 20, section: 28 },
  radius: { card: 12, input: 8 },
  component: { buttonHeight: 48, minTouchTarget: 44, contentMaxWidth: 720, glassBlur: 12 },
});
for (const [key, value] of Object.entries(themeVariables(webTheme, 'h5'))) document.documentElement.style.setProperty('--' + key, value);
