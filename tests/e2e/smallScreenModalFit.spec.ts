import { test, expect } from '@playwright/test';

test.describe('Small Screen Modal Fit & Interactions E2E', () => {
  test('verifies University and Bank modals fit on small screen viewports (800x600 and 1024x640)', async ({ page }) => {
    // 1. Set viewport to small screen 800x600
    await page.setViewportSize({ width: 800, height: 600 });

    // 2. Load root page and start new game
    await page.goto('/');
    const startGameBtn = page.locator('.title-screen__btn').first();
    await expect(startGameBtn).toBeVisible({ timeout: 5000 });
    await startGameBtn.click();

    const startLifeBtn = page.locator('.action-panel__btn').filter({ hasText: /Start Life|התחל חיים/i }).first();
    await expect(startLifeBtn).toBeVisible({ timeout: 5000 });
    await startLifeBtn.click();

    // 3. Verify HUD loads and close initial apartment modal
    const dashboard = page.locator('.dashboard, .side-hud');
    await expect(dashboard).toBeVisible({ timeout: 5000 });

    const buildingModal = page.locator('.building-modal');
    if (await buildingModal.isVisible()) {
      await page.locator('.building-modal__close').click();
      await expect(buildingModal).toBeHidden({ timeout: 3000 });
    }

    // 4. Open University via __openBuilding
    await page.evaluate(() => {
      (window as any).__openBuilding('university');
    });

    await expect(buildingModal).toBeVisible({ timeout: 5000 });
    await expect(buildingModal).toContainText(/Hi-Tech U|University/i);

    // Verify folder tab ears above University modal
    const uniTabEars = page.locator('[data-testid="university-tab-ears"]');
    await expect(uniTabEars).toBeVisible();

    const availableEar = page.locator('[data-testid="tab-ear-available"]');
    const treeEar = page.locator('[data-testid="tab-ear-tree"]');
    await expect(availableEar).toBeVisible();
    await expect(treeEar).toBeVisible();
    await expect(availableEar).toHaveClass(/building-modal__tab-ear--active/);

    // Verify University does not render redundant "Available Degrees" section title
    await expect(buildingModal).not.toContainText(/Available Degrees/i);

    // Verify unenrolled class card does not display "Available" or "Tuition: $"
    const unenrolledCard = page.locator('[data-testid^="unenrolled-class-"]').first();
    await expect(unenrolledCard).toBeVisible();
    await expect(unenrolledCard).not.toContainText(/Available/i);
    await expect(unenrolledCard).not.toContainText(/Tuition:\s*\$/i);

    // Verify header and face are compact (not consuming 1/3 of the modal)
    const headerEl = page.locator('.building-modal__header');
    const headerBox = await headerEl.boundingBox();
    expect(headerBox).not.toBeNull();
    if (headerBox) {
      expect(headerBox.height).toBeLessThanOrEqual(45);
    }

    const faceEl = page.locator('.building-modal__face');
    const faceBox = await faceEl.boundingBox();
    expect(faceBox).not.toBeNull();
    if (faceBox) {
      expect(faceBox.height).toBeLessThanOrEqual(36);
    }

    // Click unenrolled class card -> triggers clerk speech bubble
    await unenrolledCard.click();
    const clerkBubble = page.locator('.speech-bubble');
    await expect(clerkBubble).toBeVisible({ timeout: 3000 });
    await expect(clerkBubble).toContainText(/not enrolled in this class/i);

    // Switch to Class Tree tab ear
    await treeEar.click();
    await expect(treeEar).toHaveClass(/building-modal__tab-ear--active/);
    await expect(availableEar).not.toHaveClass(/building-modal__tab-ear--active/);

    // Check modal boundary fits within 800x600 viewport
    const uniBox = await buildingModal.boundingBox();
    expect(uniBox).not.toBeNull();
    if (uniBox) {
      expect(uniBox.y).toBeGreaterThanOrEqual(0);
      expect(uniBox.y + uniBox.height).toBeLessThanOrEqual(605); // modal fits in small viewport
    }

    // Close University modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 5. Open Bank via __openBuilding
    await page.evaluate(() => {
      (window as any).__openBuilding('bank');
    });

    await expect(buildingModal).toBeVisible({ timeout: 5000 });
    await expect(buildingModal).toContainText(/Bank/i);

    // Verify folder tab ears above Bank modal
    const bankTabEars = page.locator('[data-testid="bank-tab-ears"]');
    await expect(bankTabEars).toBeVisible();

    const bankingEar = page.locator('[data-testid="tab-ear-banking"]');
    const stocksEar = page.locator('[data-testid="tab-ear-stocks"]');
    const loansEar = page.locator('[data-testid="tab-ear-loans"]');

    await expect(bankingEar).toBeVisible();
    await expect(stocksEar).toBeVisible();
    await expect(loansEar).toBeVisible();
    await expect(bankingEar).toHaveClass(/building-modal__tab-ear--active/);

    // Verify Deposit and Withdraw buttons remain compact enough to fit comfortably at 800x600
    // (Bank does not overflow at 800x600, so non-compact full-size buttons ~50px tall are used)
    const depositBtn = page.locator('[data-testid="btn-bank-deposit"]');
    const withdrawBtn = page.locator('[data-testid="btn-bank-withdraw"]');
    await expect(depositBtn).toBeVisible();
    await expect(withdrawBtn).toBeVisible();

    const depositBox = await depositBtn.boundingBox();
    expect(depositBox).not.toBeNull();
    if (depositBox) {
      expect(depositBox.height).toBeLessThanOrEqual(56);
    }

    // Switch to Stocks tab ear
    await stocksEar.click();
    await expect(stocksEar).toHaveClass(/building-modal__tab-ear--active/);

    // Switch to Loans tab ear
    await loansEar.click();
    await expect(loansEar).toHaveClass(/building-modal__tab-ear--active/);

    // Check bank boundary fits within 800x600 viewport
    const bankBox = await buildingModal.boundingBox();
    expect(bankBox).not.toBeNull();
    if (bankBox) {
      expect(bankBox.y).toBeGreaterThanOrEqual(0);
      expect(bankBox.y + bankBox.height).toBeLessThanOrEqual(605);
    }

    // 6. Test Work Console toggle and slim WORK dock button
    // When Work Console is closed, bottom WORK dock button is visible and slim
    const workDockBtn = page.locator('[data-testid="btn-work-dock"]');
    if (await workDockBtn.isVisible()) {
      await expect(workDockBtn).toHaveText(/💼 WORK/);
      // Click WORK dock to open console
      await workDockBtn.click();

      // Console wing opens
      const workWing = page.locator('.work-card-wing');
      await expect(workWing).toBeVisible({ timeout: 3000 });

      // Bottom WORK dock button should now be completely hidden
      await expect(workDockBtn).toBeHidden();

      // Close Work Console via wing close button
      const closeWingBtn = page.locator('[data-testid="btn-close-work-console"]');
      await closeWingBtn.click();
      await expect(workWing).toBeHidden();

      // Bottom WORK dock button re-appears
      await expect(workDockBtn).toBeVisible();
      await expect(workDockBtn).toHaveText(/💼 WORK/);
    }

    // Close Bank modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 7. Test in 1024x640 viewport
    await page.setViewportSize({ width: 1024, height: 640 });

    // Reopen University
    await page.evaluate(() => {
      (window as any).__openBuilding('university');
    });
    await expect(buildingModal).toBeVisible();
    const uniBox1024 = await buildingModal.boundingBox();
    expect(uniBox1024).not.toBeNull();
    if (uniBox1024) {
      expect(uniBox1024.y + uniBox1024.height).toBeLessThanOrEqual(645);
    }

    // Reopen Bank
    await page.locator('.building-modal__close').click();
    await page.evaluate(() => {
      (window as any).__openBuilding('bank');
    });
    await expect(buildingModal).toBeVisible();
    const bankBox1024 = await buildingModal.boundingBox();
    expect(bankBox1024).not.toBeNull();
    if (bankBox1024) {
      expect(bankBox1024.y + bankBox1024.height).toBeLessThanOrEqual(645);
    }

    // Close Bank modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 8. Test Settings modal on small screen: does not shrink to board scale and can be full screen
    await page.setViewportSize({ width: 800, height: 600 });
    const settingsBtn = page.locator('#btn-settings');
    await expect(settingsBtn).toBeVisible();
    await settingsBtn.click();

    const settingsOverlay = page.locator('.settings-modal-overlay');
    await expect(settingsOverlay).toBeVisible();

    const settingsContent = page.locator('[data-testid="settings-modal-content"]');
    await expect(settingsContent).toBeVisible();

    // Verify Settings content occupies the full small viewport instead of shrinking to board scale
    const settingsBox = await settingsContent.boundingBox();
    expect(settingsBox).not.toBeNull();
    if (settingsBox) {
      expect(settingsBox.width).toBeGreaterThanOrEqual(780);
      expect(settingsBox.height).toBeGreaterThanOrEqual(580);
    }

    // Test fullscreen button toggle
    const fullscreenToggleBtn = page.locator('[data-testid="btn-settings-fullscreen"]');
    await expect(fullscreenToggleBtn).toBeVisible();
    await fullscreenToggleBtn.click();
    await expect(settingsContent).toHaveClass(/settings-modal-content--fullscreen/);

    // Close Settings modal via close button
    const closeSettingsBtn = page.locator('.settings-modal-content button').first();
    await closeSettingsBtn.click();
    await expect(settingsOverlay).toBeHidden();

    // 9. Open Pawn Shop on small screen (800x600)
    await page.evaluate(() => {
      (window as any).__openBuilding('pawn_shop');
    });
    await expect(buildingModal).toBeVisible({ timeout: 5000 });
    await expect(buildingModal).toContainText(/Pawn/i);

    // Verify tabs are sticky and visible
    const pawnBuyTab = page.locator('[data-testid="tab-pawnshop-buy"]');
    const pawnPawnTab = page.locator('[data-testid="tab-pawnshop-pawn"]');
    await expect(pawnBuyTab).toBeVisible();
    await expect(pawnPawnTab).toBeVisible();

    // Verify modal boundary fits within 800x600 viewport
    const pawnBox = await buildingModal.boundingBox();
    expect(pawnBox).not.toBeNull();
    if (pawnBox) {
      expect(pawnBox.y).toBeGreaterThanOrEqual(0);
      expect(pawnBox.y + pawnBox.height).toBeLessThanOrEqual(605);
    }

    // Switch to Pawn & Redeem tab
    await pawnPawnTab.click();
    await expect(buildingModal).toContainText(/Sell Items|Buy Back/i);

    // Verify pawn modal still fits within 800x600 viewport
    const pawnBoxTab2 = await buildingModal.boundingBox();
    expect(pawnBoxTab2).not.toBeNull();
    if (pawnBoxTab2) {
      expect(pawnBoxTab2.y).toBeGreaterThanOrEqual(0);
      expect(pawnBoxTab2.y + pawnBoxTab2.height).toBeLessThanOrEqual(605);
    }

    // Close Pawn Shop modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 10. Test Pawn Shop Mini Game Cards (Appraisal Dilemma) on 800x600
    await page.evaluate(() => {
      (window as any).__triggerAppraisalDilemma();
    });
    const dilemmaModal = page.locator('[data-testid="appraisal-dilemma-modal"]');
    await expect(dilemmaModal).toBeVisible({ timeout: 5000 });
    const dilemmaContent = page.locator('[data-testid="appraisal-dilemma-content"]');
    await expect(dilemmaContent).toBeVisible();

    // Verify modal fits within 800x600 viewport
    const dilemmaBox = await dilemmaContent.boundingBox();
    expect(dilemmaBox).not.toBeNull();
    if (dilemmaBox) {
      expect(dilemmaBox.y).toBeGreaterThanOrEqual(0);
      expect(dilemmaBox.y + dilemmaBox.height).toBeLessThanOrEqual(600);
    }

    // Verify cards are in compact form side-by-side
    const compactCards = page.locator('.appraisal-card--compact');
    await expect(compactCards).toHaveCount(4);

    // Click first option to resolve dilemma
    await page.locator('[data-testid="appraisal-option-0"]').click();
    await expect(dilemmaModal).toBeHidden({ timeout: 3000 });

    // 11. Test Pawn Shop Mini Game Cards on mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    // Dismiss orientation prompt if it appears on portrait mobile viewport
    const orientationDismissPortrait = page.locator('.orientation-prompt-btn-dismiss');
    if (await orientationDismissPortrait.isVisible()) {
      await orientationDismissPortrait.click();
      await expect(orientationDismissPortrait).toBeHidden({ timeout: 3000 });
    }
    await page.evaluate(() => {
      (window as any).__triggerAppraisalDilemma();
    });
    await expect(dilemmaModal).toBeVisible({ timeout: 5000 });
    if (await orientationDismissPortrait.isVisible()) {
      await orientationDismissPortrait.click();
      await expect(orientationDismissPortrait).toBeHidden({ timeout: 3000 });
    }

    // Verify carousel mode is active and pills exist
    const carouselEl = page.locator('.appraisal-cards-carousel');
    await expect(carouselEl).toBeVisible();
    const pills = page.locator('[data-testid^="appraisal-pill-"]');
    await expect(pills).toHaveCount(4);

    // Switch selection via pill
    await page.locator('[data-testid="appraisal-pill-1"]').click();
    await expect(page.locator('[data-testid="appraisal-pill-1"]')).toHaveClass(/appraisal-carousel-indicator__btn--active/);

    // Confirm via sticky bar
    const confirmBtn = page.locator('[data-testid="btn-confirm-appraisal-choice"]');
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();
    await expect(dilemmaModal).toBeHidden({ timeout: 3000 });

    // Reset back to 800x600 for clean state
    await page.setViewportSize({ width: 800, height: 600 });
    if (await buildingModal.isVisible()) {
      await page.locator('.building-modal__close').click();
      await expect(buildingModal).toBeHidden({ timeout: 3000 });
    }
  });

  test('verifies modal face and bank buttons retain prominent full size on large screens', async ({ page }) => {
    // 1. Set viewport to large desktop screen (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Load root page and start new game
    await page.goto('/');
    const startGameBtn = page.locator('.title-screen__btn').first();
    await expect(startGameBtn).toBeVisible({ timeout: 5000 });
    await startGameBtn.click();

    const startLifeBtn = page.locator('.action-panel__btn').filter({ hasText: /Start Life|התחל חיים/i }).first();
    await expect(startLifeBtn).toBeVisible({ timeout: 5000 });
    await startLifeBtn.click();

    // 3. Verify HUD loads and close initial apartment modal
    const dashboard = page.locator('.dashboard, .side-hud');
    await expect(dashboard).toBeVisible({ timeout: 5000 });

    const buildingModal = page.locator('.building-modal');
    if (await buildingModal.isVisible()) {
      await page.locator('.building-modal__close').click();
      await expect(buildingModal).toBeHidden({ timeout: 3000 });
    }

    // 4. Open Bank on large screen
    await page.evaluate(() => {
      (window as any).__openBuilding('bank');
    });

    await expect(buildingModal).toBeVisible({ timeout: 5000 });
    await expect(buildingModal).not.toHaveClass(/building-modal--compact/);

    // Verify avatar face is prominent (height >= 40px)
    const faceEl = page.locator('.building-modal__face');
    const faceBox = await faceEl.boundingBox();
    expect(faceBox).not.toBeNull();
    if (faceBox) {
      expect(faceBox.height).toBeGreaterThanOrEqual(40);
    }

    // Verify Deposit and Withdraw buttons are full-sized and prominent (height >= 40px)
    const depositBtn = page.locator('[data-testid="btn-bank-deposit"]');
    const withdrawBtn = page.locator('[data-testid="btn-bank-withdraw"]');
    await expect(depositBtn).toBeVisible();
    await expect(withdrawBtn).toBeVisible();

    const depositBox = await depositBtn.boundingBox();
    expect(depositBox).not.toBeNull();
    if (depositBox) {
      expect(depositBox.height).toBeGreaterThanOrEqual(40);
    }

    // Close Bank modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 5. Open Pawn Shop on large screen
    await page.evaluate(() => {
      (window as any).__openBuilding('pawn_shop');
    });
    await expect(buildingModal).toBeVisible({ timeout: 5000 });
    await expect(buildingModal).not.toHaveClass(/building-modal--compact/);

    // Close Pawn Shop modal
    await page.locator('.building-modal__close').click();
    await expect(buildingModal).toBeHidden({ timeout: 3000 });

    // 6. Test Pawn Shop Mini Game Cards on large screen (1440x900)
    await page.evaluate(() => {
      (window as any).__triggerAppraisalDilemma();
    });
    const largeDilemma = page.locator('[data-testid="appraisal-dilemma-modal"]');
    await expect(largeDilemma).toBeVisible({ timeout: 5000 });
    // Verify spacious mode: not compact cards
    await expect(page.locator('.appraisal-card--compact')).toHaveCount(0);
    await expect(page.locator('.appraisal-cards-carousel')).toHaveCount(0);

    // Resolve dilemma
    await page.locator('[data-testid="appraisal-option-0"]').click();
    await expect(largeDilemma).toBeHidden({ timeout: 3000 });
    if (await buildingModal.isVisible()) {
      await page.locator('.building-modal__close').click();
    }
  });

  test('verifies Settings modal fits phone screens (landscape 844x390 and portrait 390x844) with accessible touch targets', async ({ page }) => {
    // 1. Phone landscape viewport (844x390, e.g. iPhone 12/13/14)
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');

    const startGameBtn = page.locator('.title-screen__btn').first();
    await expect(startGameBtn).toBeVisible({ timeout: 5000 });
    await startGameBtn.click();

    const startLifeBtn = page.locator('.action-panel__btn').filter({ hasText: /Start Life|התחל חיים/i }).first();
    await expect(startLifeBtn).toBeVisible({ timeout: 5000 });
    await startLifeBtn.click();

    // Close initial apartment modal if open
    const buildingModal = page.locator('.building-modal');
    if (await buildingModal.isVisible()) {
      await page.locator('.building-modal__close').click();
      await expect(buildingModal).toBeHidden({ timeout: 3000 });
    }

    // Open Settings modal
    const settingsBtn = page.locator('#btn-settings');
    await expect(settingsBtn).toBeVisible();
    await settingsBtn.click();

    const settingsContent = page.locator('[data-testid="settings-modal-content"]');
    await expect(settingsContent).toBeVisible();

    // Verify modal fits within the 844x390 phone landscape viewport
    const landscapeBox = await settingsContent.boundingBox();
    expect(landscapeBox).not.toBeNull();
    if (landscapeBox) {
      expect(landscapeBox.x).toBeGreaterThanOrEqual(0);
      expect(landscapeBox.y).toBeGreaterThanOrEqual(0);
      expect(landscapeBox.width).toBeLessThanOrEqual(845);
      expect(landscapeBox.height).toBeLessThanOrEqual(395);
    }

    // Verify top close button has accessible tap size (>= 40px)
    const closeBtn = page.locator('.settings-modal__close');
    await expect(closeBtn).toBeVisible();
    const closeBox = await closeBtn.boundingBox();
    expect(closeBox).not.toBeNull();
    if (closeBox) {
      expect(closeBox.width).toBeGreaterThanOrEqual(40);
      expect(closeBox.height).toBeGreaterThanOrEqual(40);
    }

    // Verify category quick jump pills are visible
    const interfacePill = page.locator('[data-testid="pill-goto-interface"]');
    const graphicsPill = page.locator('[data-testid="pill-goto-graphics"]');
    await expect(interfacePill).toBeVisible();
    await expect(graphicsPill).toBeVisible();

    // Test quick jump to Graphics
    await graphicsPill.click();
    await expect(page.locator('[data-testid="category-header-graphics"]')).toBeVisible();

    // Verify bottom action buttons (Export Save, Close) are visible and fit without overflow
    const exportSaveBtn = page.locator('[data-testid="btn-export-save"]');
    await expect(exportSaveBtn).toBeVisible();
    const footerCloseBtn = page.locator('.settings-modal-footer .settings-modal-footer__close');
    await expect(footerCloseBtn).toBeVisible();
    const footerCloseBox = await footerCloseBtn.boundingBox();
    expect(footerCloseBox).not.toBeNull();
    if (footerCloseBox) {
      expect(footerCloseBox.y + footerCloseBox.height).toBeLessThanOrEqual(395);
    }

    // Close settings via footer Close button
    await footerCloseBtn.click();
    await expect(settingsContent).toBeHidden({ timeout: 3000 });

    // 2. Test in phone portrait mode (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);

    // Dismiss orientation prompt if it appears
    const orientationDismiss = page.locator('.orientation-prompt-btn-dismiss');
    if (await orientationDismiss.isVisible()) {
      await orientationDismiss.click();
      await expect(orientationDismiss).toBeHidden({ timeout: 3000 });
    }

    // Reopen settings in portrait mode
    await settingsBtn.click();
    await expect(settingsContent).toBeVisible();

    // Verify portrait modal fits within viewport
    const portraitBox = await settingsContent.boundingBox();
    expect(portraitBox).not.toBeNull();
    if (portraitBox) {
      expect(portraitBox.width).toBeLessThanOrEqual(395);
      expect(portraitBox.height).toBeLessThanOrEqual(845);
    }

    // Close via top close button
    await closeBtn.click();
    await expect(settingsContent).toBeHidden({ timeout: 3000 });
  });
});
