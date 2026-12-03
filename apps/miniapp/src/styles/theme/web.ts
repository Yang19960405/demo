import { createTheme, themeVariables } from '@store-ledger/theme';

// All browser density decisions live here; domain screens consume semantic tokens.
export const webTheme = createTheme({
  color: { page: '#FDFBF7', secondary: '#7A7069', purchase: '#FFF1E8', sales: '#FBE9E4', expense: '#F3EBE3', border: '#EDE2D6', muted: '#F5F0EA', controlBorder: '#EDE2D6', glass: 'rgba(253,251,247,0.94)' },
  font: { body: 14, secondary: 12, title: 17, hero: 30, lineHeight: 1.6 },
  space: { small: 8, medium: 12, regular: 16, large: 20, section: 28 },
  radius: { card: 20, input: 12 },
  component: { buttonHeight: 48, minTouchTarget: 48, contentMaxWidth: 480, glassBlur: 12 },
});
for (const [key, value] of Object.entries(themeVariables(webTheme, 'h5'))) document.documentElement.style.setProperty('--' + key, value);
