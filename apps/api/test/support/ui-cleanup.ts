import type { Browser } from '@playwright/test';
/** Drain API proxy handlers before disposing their request context and closing the fixture API. */
export async function closeBrowser(browser: Browser) {
  for (const context of browser.contexts()) {
    for (const page of context.pages()) await page.unrouteAll({ behavior: 'wait' });
  }
  await browser.close();
}
