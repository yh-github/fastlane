# Quality Hardening & Glitch Reduction Plan

Living checklist for improving code quality, stability, RTL/GUI fidelity, and test coverage across *The Fast Lane*. Designed so any fresh conversation can pick up the next unchecked phase cleanly.

> [!IMPORTANT]
> Preserve authentic Sierra replica behavior in `1990_classic_floppy` and `1990_classic_cdrom` (see [implementation_and_variants_guide.md](file:///home/yoavh/code/antigravity/fastlane/docs/implementation_and_variants_guide.md)). Do not change UX unless fixing an actual glitch.

---

## Previously Completed (Baseline)
- [x] Fixed conditional React Rules of Hooks errors in `InventoryModal.tsx` and `NewspaperModal.tsx` (`oxlint --quiet`: **0 errors**).
- [x] Fixed unowned `pawn_item` exploit, `pawn_knick_knacks` negative count, `ensurePlayerCurios` mutation & `Date.now()`, `resolveWeekendChoice` deck/class mutations & `*_req` keys, Advanced `study` enrollment guard, `movementActions` 0-hour robbery & `debugQueue` mutation, `gameController` `insideBuilding` bug, `synergyEngine` multi-TV stacking, `dataLoader` `replaceFiles` inheritance & circular `baseCampaign` check, `debugEvents` penthouse immunity, `logCategorizer` numeric diff crash, `statDiffTracker` `-$50` formatting, `mapRenderer` `activeInstanceId` checks & `rAF`/`setTimeout` cancellation, `useNavigationGuard` history cleanup, `sw.js` `cache.put` quota isolation, `jobShiftSummary`/`jobShiftExecution` Busy Week parity, `healthAndFoodPhase` `alreadyAteThisTurn` spoilage backup & `events.cannedFoodConsumed`, and `processRentDebt` garnishment clamp.
- [x] Hardened fail-fast config validation in `dataLoader.ts` / `rules.ts` (all 6 `gameRules` keys, 8 `workMistake*`/`career*` keys, `winConditions` entries, `stocks`/`events`/`synergies`), updated campaign configs & golden snapshots, and removed drifting config fallbacks.
- [x] Extracted shared helpers/hooks: `jobBusyWeek.ts`, `useHomeModalLayout.ts`, `useAuthenticBuilding.ts` (migrated `AuthenticHome` & `AuthenticBroker`), and `handleApplianceBreak` in `maintenanceAndDecayPhase.ts`.

---

## Phase 1: Stability, Error Boundaries & Quick High-Signal Fixes
- [x] Add reusable `src/ui/ErrorBoundary.tsx` and wrap `<App />` root content, `<GameMap />`, and `<BuildingModal />`.
- [x] Gate `window.__openBuilding` and `window.__triggerAppraisalDilemma` behind `import.meta.env.DEV` in `src/ui/GameSession.tsx`.
- [x] Fix `GameSession.tsx` auto-save `visibilitychange`/`pagehide` listeners to read the latest snapshot from a ref instead of re-binding on every action.
- [x] Fix `GameSession.tsx` `onNodeClick` so it does not call `closeModal()` before confirming the click can proceed (guard `!isAiTurn && !isAnimating`).
- [x] Memoize empty fallback arrays in `ApartmentFurnishings.tsx` (`ownedBooks`) and `AuthenticPawnShop.tsx` (`pawnableAppliances`, plus missing `pawnRedeemRate` dep).
- [x] Clean up unused `enteredBuildingThisTurn` destructures in `src/engine/gameController.ts` (lines 178, 199).
- [x] Validate `data.version` in `src/utils/saveManager.ts` (`loadAutoSave`).
- [x] Add unit tests in `src/ui/ErrorBoundary.test.tsx` and `saveManager.test.ts` (version check).

---

## Phase 2: Migrate Remaining `Authentic*.tsx` Buildings & Fix `Escape` / Stale Closures
- [x] Migrate the remaining 11 authentic buildings to `useAuthenticBuilding`:
  - `AuthenticBank.tsx`
  - `AuthenticBlacksMarket.tsx`
  - `AuthenticEmploymentOffice.tsx`
  - `AuthenticFactory.tsx`
  - `AuthenticMonolithBurgers.tsx`
  - `AuthenticPawnShop.tsx`
  - `AuthenticQtClothing.tsx`
  - `AuthenticRentOffice.tsx`
  - `AuthenticSocketCity.tsx`
  - `AuthenticUniversity.tsx`
  - `AuthenticZMart.tsx`
- [x] Convert the remaining 9 bubble-phase `Escape` `keydown` handlers to capture-phase with `e.stopImmediatePropagation()`.
- [x] Resolve the remaining `react-hooks/exhaustive-deps` warnings across `Authentic*.tsx`, `AuthenticGoalsModal.tsx`, and `AuthenticInventoryModal.tsx` (using refs for latest callbacks where listeners shouldn't churn).
- [x] Add smoke/keyboard tests for at least the untested authentic buildings (`AuthenticPawnShop`, `AuthenticUniversity`, `AuthenticRentOffice`, `AuthenticEmploymentOffice`, `AuthenticBlacksMarket`, `AuthenticFactory`, `AuthenticQtClothing`, `AuthenticSocketCity`, `AuthenticZMart`).

---

## Phase 3: RTL Logical CSS & Hardcoded i18n Cleanup
- [x] Replace remaining physical CSS (`marginLeft`/`marginRight`/`paddingLeft`/`paddingRight`/`borderLeft`/`borderRight`, `textAlign: 'left'|'right'`) with logical equivalents (`marginInlineStart`, `paddingInlineStart`, `borderInlineStart`, `textAlign: 'start'|'end'`) in:
  - `src/ui/Dashboard.tsx`
  - `src/ui/HudAttributeInfoModal.tsx`
  - `src/ui/BuildingModal.tsx`
  - `src/ui/InventoryModal.tsx`
  - `src/ui/RulesScreen.tsx` & `src/ui/rules/*.tsx`
  - `src/ui/buildings/BankInterface.tsx`
  - `src/ui/buildings/HomeRelax.tsx`
  - `src/ui/buildings/StoreFront.tsx`
  - `src/ui/buildings/UniversityRegistry.tsx`
  - `src/ui/CardView.tsx`, `src/ui/ResumePromptModal.tsx`, `src/ui/buildings/work/AppraisalDilemmaModal.tsx`
- [x] Note: leave authentic fixed pixel-art speech bubble pointers alone if directional mirroring would misalign with Sierra artwork.
- [x] Move remaining hardcoded English strings to `src/locales/en.json` & `src/locales/he.json`:
  - `src/App.tsx` (loading/error copy, PWA update banner)
  - `src/ui/SettingsModal.tsx` (PWA update status labels)
  - `src/hooks/gameEngine/statDiffTracker.ts` (stat diff labels — keep test assertions in sync)

---

## Phase 4: Persistence, PWA & Engine Hook Hardening
- [x] Version `MEDIA_CACHE` in `public/sw.js` (e.g. manifest/asset hash emitted by `vite.config.ts`) so replaced images under `/assets/` invalidate for returning users.
- [x] Move `purchasedItemKeys` in `src/ui/buildings/PawnShop.tsx` out of ephemeral local `useState` into game state so sold-out rummage/broken items persist across modal close/reopen.
- [x] Move side effects (`replayDataRef.current.steps.push`, `openModal`, `triggerAnim`, `triggerScreenShake`, `addLog`) out of the `setGameState(prev => ...)` updater in `src/hooks/useGameEngine.ts` so React StrictMode cannot double-invoke them.
- [x] Defer `URL.revokeObjectURL(url)` slightly in `exportSaveToFile` / `exportReplayToFile` (`src/utils/saveManager.ts`) and update `saveManager.test.ts` with fake timers.
- [x] Clean up unused `oxlint` warnings in `src/` (`no-useless-escape`, `no-unused-vars`).

---

## Phase 5: High-Value Test Coverage Gaps
- [x] Add unit tests for `src/hooks/useGameEngine.ts` (move, exit/re-enter building, `end-turn` double-click guard, AI loop cancellation).
- [x] Add unit tests for `src/ui/GameSession.tsx` (global `Escape` precedence with `HudAttributeInfoModal`, `streetRobberyNotice`, and building modal).
- [x] Add unit tests for `src/graphics/mapRenderer.ts` (init cancellation race, `cancelAllAnimations`, overlap offset).
- [x] Add unit tests for `src/engine/actions/homeActions.ts` and `src/engine/actions/financeActions.ts` (guards, negative inputs, cooking/prep meals, loan breakdown).
- [x] Add tests switching `guiStyle` between `'authentic'` and `'generated'` while `InventoryModal` and `NewspaperModal` are mounted.

---

## Phase 6: Larger Architectural Refactors (Commit Working Tree First!)
- [ ] Commit existing uncommitted work in logical groups before splitting large files.
- [ ] Split `src/ui/BuildingModal.tsx` (1,643 lines) into router, chrome/header, park/arcade panels, and burglary details modal.
- [ ] Split `src/ui/buildings/home/DurableCardModal.tsx` (1,524 lines) by card section/category.
- [ ] Split `src/engine/actions/parkActions.ts` (1,438 lines) into arcade, park actions, and encounter resolution modules.
- [ ] Encapsulate module-level mutable singletons in `src/graphics/mapRenderer.ts` into a renderer instance object.
- [ ] Remove unused GOAP `cost`/`effect` scaffolding in `src/engine/aiEngine.ts`.
