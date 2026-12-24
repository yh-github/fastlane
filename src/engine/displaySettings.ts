/**
 * displaySettings.ts — How the game looks, as opposed to how it plays.
 *
 * A campaign's `gameRules` file sets both, so they are read together and split
 * here. Display settings never reach the game state: they belong to the person
 * looking at the screen (see `useDisplaySettings`), and no engine code reads them.
 */
import { GAME_RULE_KEYS, type GameRules, type GuiStyle } from './rules';

export interface DisplaySettings {
  /**
   * Enables money transaction popups and other UI animations.
   * Classic Floppy/CD-ROM: false. QoL Improved: true.
   */
  enableAnimations: boolean;

  /**
   * If true, clerks' speech bubbles are typed letter by letter. If false, the text appears at once.
   */
  typeClerkText: boolean;

  /**
   * If true, displays item graphics next to items in menus and inventory.
   */
  showItemImages: boolean;

  /**
   * HUD layout style: 'auto' (automatic detection based on screen orientation), 'side' (modern 2-column sidebar), or 'top' (classic desktop top-bar).
   */
  hudLayout: 'auto' | 'side' | 'top';

  /** Visual theme: modern vector board, or the authentic 1990 Sierra VGA look. */
  guiStyle: GuiStyle;

  /**
   * ADVANCED: Work Console GUI style for workplaces ('popup' or 'flanking').
   */
  workConsoleStyle: 'popup' | 'flanking';

  /**
   * If true, renders character sprites with nearest-neighbor crisp pixelation.
   * If false, renders with smooth bilinear filtering.
   */
  pixelatedSprites: boolean;

  /**
   * If true, renders character sprites with transparent background instead of solid color.
   */
  removeCharacterBg: boolean;

  /**
   * If true, renders the board using authentic curved sidewalks and non-straight waypoint paths from the original game.
   */
  authenticCurvedPaths: boolean;

  /**
   * Shows coordinate and dimension readout toolbar on building location windows.
   */
  showWindowPositionSize: boolean;

  /**
   * Allows dragging header and resizing corner handle on building location windows.
   */
  allowWindowMoveResize: boolean;
}

/** Everything a campaign's `gameRules` file holds. */
export type CampaignRules = GameRules & DisplaySettings;

export const DISPLAY_SETTING_KEYS = [
  'enableAnimations',
  'typeClerkText',
  'showItemImages',
  'hudLayout',
  'guiStyle',
  'workConsoleStyle',
  'pixelatedSprites',
  'removeCharacterBg',
  'authenticCurvedPaths',
  'showWindowPositionSize',
  'allowWindowMoveResize',
] as const satisfies readonly (keyof DisplaySettings)[];

function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  return Object.fromEntries(keys.filter(key => key in source).map(key => [key, source[key]])) as Pick<T, K>;
}

export function pickGameRules(rules: GameRules): GameRules {
  return pick(rules, GAME_RULE_KEYS) as GameRules;
}

export function pickDisplaySettings(rules: DisplaySettings): DisplaySettings {
  return pick(rules, DISPLAY_SETTING_KEYS);
}
