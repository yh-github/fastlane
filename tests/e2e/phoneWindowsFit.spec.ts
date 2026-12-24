import { test, expect, type Page } from '@playwright/test';
import { dismissGreeting, startNewLife } from './helpers';

const PHONES = {
  landscape: { width: 844, height: 390 },
  portrait: { width: 390, height: 844 },
};

/** The buttons of the open window that a finger cannot reach, even after scrolling to them. */
async function findUnreachableButtons(page: Page) {
  return page.locator('.building-modal').evaluate((modal) => {
    const unreachable: string[] = [];
    for (const button of modal.querySelectorAll('button, select')) {
      button.scrollIntoView({ block: 'nearest' });
      const box = button.getBoundingClientRect();
      if (box.width === 0) continue;
      const isOutside = box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight;
      const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (isOutside || !onTop || !button.contains(onTop)) unreachable.push(button.textContent ?? '');
    }
    return unreachable;
  });
}

for (const [name, viewport] of Object.entries(PHONES)) {
  test.describe(`on a phone in ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      if (name === 'portrait') await page.getByTestId('orientation-btn-dismiss').click();
      // This version has the most buildings and stats
      await page.getByTestId('select-campaign').selectOption('advanced_2000');
      await startNewLife(page); // With the home window open
    });

    test('building windows use the whole space and every button can be reached', async ({ page }) => {
      const board = (await page.locator('.game-viewport').boundingBox())!;
      for (const building of ['bank', 'university', 'z_mart', 'eastside_park']) {
        await page.evaluate((id) => (window as any).__openBuilding(id), building);
        const modal = page.locator('.building-modal');
        await expect(modal).toBeVisible();
        if (building !== 'eastside_park') await dismissGreeting(page); // Nobody works in the park

        const box = (await modal.boundingBox())!;
        expect(box.width, building).toBeGreaterThan(board.width * 0.8);
        expect(box.height, building).toBeGreaterThan(board.height * 0.85);
        expect(await findUnreachableButtons(page), building).toEqual([]);
      }
    });

    test('the home panels and the stat explanations stay on the screen', async ({ page }) => {
      expect(await findUnreachableButtons(page)).toEqual([]);
      for (const wing of ['leisure', 'chores']) {
        await page.getByTestId(`toggle-wing-${wing}`).click();
        const panel = page.getByTestId(`home-wing-${wing === 'leisure' ? 'left' : 'right'}`);
        await expect(panel).toBeInViewport({ ratio: 1 });
        await page.getByTestId(`btn-close-wing-${wing}`).click();
        await expect(panel).toBeHidden();
      }

      await page.locator('#stat-mental').click();
      const infoCard = page.getByTestId('hud-info-card');
      await expect(infoCard).toBeVisible();
      await page.getByTestId('hud-info-close').click(); // Fails if the stats bar covers it
      await expect(infoCard).toBeHidden();
    });
  });
}
