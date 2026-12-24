import { test, expect, type Page } from '@playwright/test';
import { startNewLife } from './helpers';

const SCREENS = {
  laptop: { width: 1366, height: 650 },
  'small laptop': { width: 1024, height: 640 },
  phone: { width: 844, height: 390 },
  'small phone': { width: 667, height: 375 },
  'low phone': { width: 740, height: 320 },
  'phone in portrait': { width: 390, height: 844 },
};

/** Everything on the start screens that is cut off, or that has to be scrolled to. */
async function findMisfits(page: Page, root: string) {
  return page.locator(root).evaluate((element) => {
    const misfits: string[] = [];
    for (const child of [element, ...element.querySelectorAll('*')]) {
      const name = `${child.tagName} ${child.className} ${(child.textContent ?? '').slice(0, 30)}`;
      const scrolls = /auto|scroll/.test(getComputedStyle(child).overflowY);
      if (scrolls && child.scrollHeight > child.clientHeight + 1) misfits.push(`scrolls: ${name}`);
      const box = child.getBoundingClientRect();
      const isOutside = box.top < -1 || box.left < -1 || box.bottom > innerHeight + 1 || box.right > innerWidth + 1;
      if (box.width > 0 && isOutside) misfits.push(`cut off: ${name}`);
    }
    return misfits;
  });
}

for (const [name, viewport] of Object.entries(SCREENS)) {
  test(`start screens fit without scrolling: ${name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
    const isPortrait = viewport.height > viewport.width;
    const dismissRotation = async () => {
      if (isPortrait) await page.getByTestId('orientation-btn-dismiss').click();
    };
    await page.setViewportSize(viewport);
    await page.goto('/');
    await dismissRotation();

    for (const language of ['he', 'en']) {
      await page.locator('.title-screen__language').selectOption(language);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      expect(await findMisfits(page, '.title-screen')).toEqual([]);
    }

    // This version has the most goals to set
    await page.getByTestId('select-campaign').selectOption('advanced_2000');
    await page.locator('.title-screen__btn').first().click();
    for (let players = 1; players <= 4; players++) {
      if (players > 1) await page.locator('.setup-screen__add').click();
      await expect(page.getByTestId(`player-setup-${players - 1}`)).toBeVisible();
      expect(await findMisfits(page, '[data-testid="setup-screen"]')).toEqual([]);
    }
    await page.getByTestId('btn-setup-back').click();

    await startNewLife(page);
    await page.reload();
    await dismissRotation();
    await expect(page.getByTestId('resume-prompt-modal')).toBeVisible();
    expect(await findMisfits(page, '[data-testid="resume-prompt-modal"]')).toEqual([]);
  });
}

test('leaves most of a phone in portrait to the board and its windows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('orientation-btn-dismiss').click();
  await startNewLife(page);

  const viewport = (await page.locator('.game-viewport').boundingBox())!;
  expect(viewport.height).toBeGreaterThan(844 * 0.6);

  await page.evaluate(() => (window as any).__openBuilding('bank'));
  const windowBox = (await page.locator('.building-modal').first().boundingBox())!;
  expect(windowBox.width).toBeGreaterThan(350);
  expect(windowBox.height).toBeGreaterThan(400);
});
