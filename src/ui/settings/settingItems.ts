import type { ToggleableRule } from '../../engine/debugActions';
import type { DisplaySettings } from '../../engine/displaySettings';

/** Translation key under `settings.` and its English text. */
export type SettingText = readonly [key: string, text: string];

type SwitchKey = { [K in keyof DisplaySettings]: DisplaySettings[K] extends boolean ? K : never }[keyof DisplaySettings];
type ChoiceKey = Exclude<keyof DisplaySettings, SwitchKey>;

interface SwitchTexts {
  testId: string;
  title: SettingText;
  on: SettingText;
  off: SettingText;
}

/** A gameplay rule. It changes outcomes, so toggling it is an engine action that replays record. */
export type RuleSwitch = SwitchTexts & { kind: 'rule'; key: ToggleableRule };
export type DisplaySwitch = SwitchTexts & { kind: 'display'; key: SwitchKey };

/** Clicking steps through the options in order. */
export type DisplayChoice = {
  [K in ChoiceKey]: {
    kind: 'choice';
    key: K;
    testId: string;
    title: SettingText;
    options: readonly { value: DisplaySettings[K]; description: SettingText; badgeClass?: string }[];
  }
}[ChoiceKey];

export type SettingItem = RuleSwitch | DisplaySwitch | DisplayChoice;

export const INTERFACE_SETTINGS: readonly SettingItem[] = [
  {
    kind: 'rule', key: 'helpfulUI', testId: 'setting-helpful-ui',
    title: ['helpfulUI', 'Helpful Interface'],
    on: ['helpfulUIOn', 'Displays exact prices, wage estimates, and burglary risk (ON)'],
    off: ['helpfulUIOff', 'Authentic minimal information (OFF)'],
  },
  {
    kind: 'display', key: 'enableAnimations', testId: 'setting-enable-animations',
    title: ['animations', 'Floating Stat Popups & Effects'],
    on: ['animationsOn', 'Displays floating numbers and icons when stats change (ON)'],
    off: ['animationsOff', 'Suppressed stat change popups (OFF)'],
  },
  {
    kind: 'display', key: 'typeClerkText', testId: 'setting-type-clerk-text',
    title: ['typeClerkText', 'Typed Clerk Text'],
    on: ['typeClerkTextOn', "Clerks' words appear letter by letter (ON)"],
    off: ['typeClerkTextOff', "Clerks' words appear at once (OFF)"],
  },
  {
    kind: 'display', key: 'showItemImages', testId: 'setting-show-item-images',
    title: ['showItemImages', 'Show Item Graphics'],
    on: ['itemImagesOn', 'Graphical icons in shops and inventory (ON)'],
    off: ['itemImagesOff', 'Text-only item listings (OFF)'],
  },
  {
    kind: 'choice', key: 'guiStyle', testId: 'setting-gui-style',
    title: ['guiStyle', 'GUI Presentation Mode'],
    options: [
      { value: 'generated', description: ['guiStyleGenerated', 'Generated (Modern crisp procedural vector board)'] },
      { value: 'authentic', description: ['guiStyleAuthentic', 'Authentic (1990 Sierra SCI VGA board & animated doors)'], badgeClass: 'settings-badge--amber' },
    ],
  },
  {
    kind: 'choice', key: 'hudLayout', testId: 'setting-hud-layout',
    title: ['hudLayout', 'HUD Layout Style'],
    options: [
      { value: 'auto', description: ['hudLayoutAuto', 'Auto (Landscape: Side HUD, Portrait: Top HUD)'] },
      { value: 'top', description: ['hudLayoutTop', 'Top HUD (Classic desktop top-bar)'] },
      { value: 'side', description: ['hudLayoutSide', 'Side HUD (Modern widescreen & phone landscape, 2-column sidebar with folding)'] },
    ],
  },
  {
    kind: 'choice', key: 'workConsoleStyle', testId: 'setting-work-console-style',
    title: ['workConsoleStyle', 'Work Console Style'],
    options: [
      { value: 'popup', description: ['workConsolePopup', 'Movable Window (Popup with radio modes - can move aside to watch shop)'] },
      { value: 'flanking', description: ['workConsoleFlanking', 'Flanking Wings (Fixed cards flanking the location window)'] },
    ],
  },
  {
    kind: 'rule', key: 'useSkills', testId: 'setting-use-skills',
    title: ['useSkills', 'Management & Technical Skills'],
    on: ['useSkillsOn', 'Tracks Management & Technical skills with job bonuses (ON)'],
    off: ['useSkillsOff', 'Skills disabled (OFF)'],
  },
  {
    kind: 'rule', key: 'dynamicSkillCaps', testId: 'setting-dynamic-skill-caps',
    title: ['dynamicSkillCaps', 'Dynamic Skill Caps'],
    on: ['dynamicSkillCapsOn', 'Skill caps scale with completed degrees up to 10.0 (ON)'],
    off: ['dynamicSkillCapsOff', 'Flat 10.0 skill caps (OFF)'],
  },
  {
    kind: 'rule', key: 'wageScaledEmployability', testId: 'setting-wage-scaled-employability',
    title: ['wageScaledEmployability', 'Wage-Scaled Employability'],
    on: ['wageScaledEmployabilityOn', 'Normalized wage competition, qualification margin, and tag modifiers (ON)'],
    off: ['wageScaledEmployabilityOff', 'Classic employability formula (OFF)'],
  },
  {
    kind: 'rule', key: 'locationProbation', testId: 'setting-location-probation',
    title: ['locationProbation', 'Workplace Probation on Firing'],
    on: ['locationProbationOn', 'Fired locations enter probation for the turn, halving hiring chances (ON)'],
    off: ['locationProbationOff', 'No probation penalty upon being fired (OFF)'],
  },
  {
    kind: 'display', key: 'showWindowPositionSize', testId: 'setting-show-window-position-size',
    title: ['showWindowPositionSize', 'Show Window Position & Size'],
    on: ['showWindowPositionSizeOn', 'Displays coordinate and dimension overlay on location windows (ON)'],
    off: ['showWindowPositionSizeOff', 'Hidden window coordinate and dimension overlay (OFF)'],
  },
  {
    kind: 'display', key: 'allowWindowMoveResize', testId: 'setting-allow-window-move-resize',
    title: ['allowWindowMoveResize', 'Move & Resize Location Windows'],
    on: ['allowWindowMoveResizeOn', 'Header dragging and corner resize handle enabled (ON)'],
    off: ['allowWindowMoveResizeOff', 'Fixed location window position and size (OFF)'],
  },
];

export const GRAPHICS_SETTINGS: readonly SettingItem[] = [
  {
    kind: 'display', key: 'pixelatedSprites', testId: 'setting-pixelated-sprites',
    title: ['pixelatedSprites', 'Crisp Pixel Art'],
    on: ['pixelatedOn', 'Nearest-neighbor sharp pixels (ON)'],
    off: ['pixelatedOff', 'Bilinear smoothed interpolation (OFF)'],
  },
  {
    kind: 'display', key: 'removeCharacterBg', testId: 'setting-remove-character-bg',
    title: ['removeCharacterBg', 'Remove Character Background'],
    on: ['removeBgOn', 'Transparent stage background (ON)'],
    off: ['removeBgOff', 'Original solid character background (OFF)'],
  },
  {
    kind: 'display', key: 'authenticCurvedPaths', testId: 'setting-authentic-curved-paths',
    title: ['authenticCurvedPaths', 'Authentic Curved Board'],
    on: ['curvedBoardOn', 'Authentic 1990 curved sidewalks and proportionate waypoint spacing (ON)'],
    off: ['curvedBoardOff', 'Simplified schematic rectangular layout (OFF)'],
  },
];
