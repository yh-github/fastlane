import { useCallback, useMemo, useState } from 'react';
import type { CampaignBundle } from '../engine/dataLoader';
import type { GameState } from '../engine/gameState';
import { DISPLAY_SETTING_KEYS, pickDisplaySettings, type CampaignRules, type DisplaySettings } from '../engine/displaySettings';

type Choices = Partial<DisplaySettings>;

const ON_OFF = ['true', 'false'] as const;

/** Where each choice is kept in this browser, and the values it may have. */
const STORAGE: Record<keyof DisplaySettings, { key: string; values: readonly string[] }> = {
  enableAnimations: { key: 'fastlane_animations', values: ON_OFF },
  typeClerkText: { key: 'fastlane_type_clerk_text', values: ON_OFF },
  showItemImages: { key: 'fastlane_item_images', values: ON_OFF },
  hudLayout: { key: 'fastlane_hud_layout', values: ['auto', 'side', 'top'] },
  guiStyle: { key: 'fastlane_gui_style', values: ['generated', 'authentic'] },
  workConsoleStyle: { key: 'fastlane_work_console_style', values: ['popup', 'flanking'] },
  pixelatedSprites: { key: 'fastlane_pixelated_sprites', values: ON_OFF },
  removeCharacterBg: { key: 'fastlane_remove_character_bg', values: ON_OFF },
  authenticCurvedPaths: { key: 'fastlane_curved_board', values: ON_OFF },
  showWindowPositionSize: { key: 'fastlane_window_position_size', values: ON_OFF },
  allowWindowMoveResize: { key: 'fastlane_window_move_resize', values: ON_OFF },
};

/** The choices made in this browser. Settings never changed here are left out. */
export function loadDisplayChoices(): Choices {
  const choices: Record<string, unknown> = {};
  for (const setting of DISPLAY_SETTING_KEYS) {
    const { key, values } = STORAGE[setting];
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null && values.includes(stored)) {
        choices[setting] = values === ON_OFF ? stored === 'true' : stored;
      }
    } catch {
      return {}; // Storage is blocked, e.g. in private browsing
    }
  }
  return choices as Choices;
}

function saveDisplayChoices(choices: Choices): void {
  for (const [setting, value] of Object.entries(choices)) {
    try {
      localStorage.setItem(STORAGE[setting as keyof DisplaySettings].key, String(value));
    } catch {
      return; // The choice still applies until the page closes
    }
  }
}

export function supportsGuiStyle(campaign: CampaignBundle, style: DisplaySettings['guiStyle']): boolean {
  return campaign.config.supportedGuiStyles?.includes(style) ?? true;
}

/** The campaign's own look, changed by whatever the person has chosen. */
export function resolveDisplaySettings(campaign: CampaignBundle, ...choices: Choices[]): DisplaySettings {
  const defaults = pickDisplaySettings(campaign.config.gameRules);
  const settings: DisplaySettings = Object.assign({}, defaults, ...choices);
  return supportsGuiStyle(campaign, settings.guiStyle) ? settings : { ...settings, guiStyle: defaults.guiStyle };
}

/** Rules as the views read them: how the game plays, plus how it looks. */
export type ViewRules = CampaignRules;
export type ViewState = Omit<GameState, 'rules'> & { rules: ViewRules };

/**
 * Display settings belong to this browser rather than to the game, so they carry
 * over between games and are not part of saves or replays.
 *
 * @param savedRules Rules of the game being opened. Saves made before display
 *   settings were split off still hold them, and they apply until changed here.
 */
export function useDisplaySettings(campaign: CampaignBundle, savedRules: object = {}) {
  const [choices, setChoices] = useState<Choices>(() => ({
    ...pickDisplaySettings(savedRules as DisplaySettings),
    ...loadDisplayChoices(),
  }));
  const displaySettings = useMemo(() => resolveDisplaySettings(campaign, choices), [campaign, choices]);

  const changeDisplaySettings = useCallback((change: Choices) => {
    saveDisplayChoices(change);
    setChoices(prev => ({ ...prev, ...change }));
  }, []);

  return { displaySettings, changeDisplaySettings };
}
