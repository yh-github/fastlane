import { expect, type Page } from '@playwright/test';

/**
 * From the title screen into the game, with the default goals.
 * The default campaign starts on the board, the advanced ones with the home window open.
 */
export async function startNewLife(page: Page) {
  await page.locator('.title-screen__btn').first().click();
  const originalSetup = page.getByTestId('setup-count-1');
  const start = page.locator('.action-panel__btn').filter({ hasText: /Start Life|התחל חיים/i }).first();
  await expect(originalSetup.or(start)).toBeVisible();
  if (await originalSetup.isVisible()) {
    // The 1990 replicas in their authentic look ask one thing at a time
    for (const step of ['count-1', 'character-1', 'next', 'jones-yes', 'difficulty-1', 'start']) {
      await page.getByTestId(`setup-${step}`).click();
    }
  } else {
    await start.click();
  }
  await expect(page.locator('.dashboard, .side-hud')).toBeVisible();
}

/**
 * Clicks the clerk's greeting away. It is picked at random, and on a small screen a long one
 * covers part of the window. The game ignores clicks for a moment after the clerk speaks.
 */
export async function dismissGreeting(page: Page) {
  const bubble = page.locator('.speech-bubble');
  await expect(bubble).toBeVisible();
  await expect(async () => {
    if (await bubble.isVisible()) await bubble.click({ timeout: 1000 });
    await expect(bubble).toBeHidden({ timeout: 500 });
  }).toPass();
}

/** Turning the screen to portrait asks the player to rotate the phone; this carries on in portrait. */
export async function turnToPortrait(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  const dismiss = page.locator('.orientation-prompt-btn-dismiss');
  await dismiss.click();
  await expect(dismiss).toBeHidden();
}
