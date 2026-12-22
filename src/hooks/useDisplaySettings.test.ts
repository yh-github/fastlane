// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DISPLAY_SETTING_KEYS } from '../engine/displaySettings';
import { createInitialGameState } from '../engine/gameState';
import { GAME_RULE_KEYS } from '../engine/rules';
import { createMockCampaign } from '../engine/testFactories';
import { loadDisplayChoices, useDisplaySettings } from './useDisplaySettings';

const campaign = createMockCampaign({
  config: { gameRules: { hudLayout: 'side', enableAnimations: false, guiStyle: 'generated' } },
});
const generatedOnly = createMockCampaign({ config: { supportedGuiStyles: ['generated'], gameRules: { guiStyle: 'generated' } } });

const open = (camp = campaign, savedRules?: object) => renderHook(() => useDisplaySettings(camp, savedRules)).result;

describe('useDisplaySettings', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('starts with the look of the campaign', () => {
    const { displaySettings } = open().current;
    expect(displaySettings).toMatchObject({ hudLayout: 'side', enableAnimations: false, guiStyle: 'generated' });
    expect(Object.keys(displaySettings).sort()).toEqual([...DISPLAY_SETTING_KEYS].sort());
    expect(localStorage).toHaveLength(0);
  });

  it('keeps a change for the next game', () => {
    const first = open();
    act(() => first.current.changeDisplaySettings({ hudLayout: 'top', enableAnimations: true }));
    expect(first.current.displaySettings).toMatchObject({ hudLayout: 'top', enableAnimations: true });

    expect(open().current.displaySettings).toMatchObject({ hudLayout: 'top', enableAnimations: true });
    expect(loadDisplayChoices()).toEqual({ hudLayout: 'top', enableAnimations: true });
  });

  it('reads choices stored by earlier versions', () => {
    localStorage.setItem('fastlane_curved_board', 'false');
    localStorage.setItem('fastlane_hud_layout', 'top');
    localStorage.setItem('fastlane_work_console_style', 'flanking');
    localStorage.setItem('fastlane_gui_style', 'authentic');
    expect(open().current.displaySettings).toMatchObject({
      authenticCurvedPaths: false, hudLayout: 'top', workConsoleStyle: 'flanking', guiStyle: 'authentic',
    });
  });

  it('ignores stored values that are not valid', () => {
    localStorage.setItem('fastlane_hud_layout', 'diagonal');
    localStorage.setItem('fastlane_animations', 'maybe');
    expect(open().current.displaySettings).toMatchObject({ hudLayout: 'side', enableAnimations: false });
  });

  it('does not use the authentic look where a campaign lacks it, but remembers the choice', () => {
    localStorage.setItem('fastlane_gui_style', 'authentic');
    expect(open(generatedOnly).current.displaySettings.guiStyle).toBe('generated');
    expect(open(campaign).current.displaySettings.guiStyle).toBe('authentic');
  });

  it('honours the look stored in an old save until it is changed here', () => {
    const oldSaveRules = { ...campaign.config.gameRules, hudLayout: 'top', pixelatedSprites: false };
    expect(open(campaign, oldSaveRules).current.displaySettings).toMatchObject({ hudLayout: 'top', pixelatedSprites: false });

    localStorage.setItem('fastlane_hud_layout', 'auto');
    expect(open(campaign, oldSaveRules).current.displaySettings).toMatchObject({ hudLayout: 'auto', pixelatedSprites: false });
  });

  it('still works when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const result = open();
    act(() => result.current.changeDisplaySettings({ hudLayout: 'top' }));
    expect(result.current.displaySettings.hudLayout).toBe('top');
  });
});

describe('game state', () => {
  it('holds gameplay rules only', () => {
    const state = createInitialGameState(campaign, [{ name: 'Alice', isAi: false, goals: {} }], 'node_low_cost', campaign.config.gameRules, 1);
    for (const key of DISPLAY_SETTING_KEYS) expect(state.rules).not.toHaveProperty(key);
    for (const key of Object.keys(state.rules)) expect(GAME_RULE_KEYS).toContain(key);
    expect(state.rules.useSkills).toBe(campaign.config.gameRules.useSkills);
  });
});
