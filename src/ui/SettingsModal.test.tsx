import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { SettingsModal } from './SettingsModal';
import { GRAPHICS_SETTINGS, INTERFACE_SETTINGS } from './settings/settingItems';
import { useDisplaySettings } from '../hooks/useDisplaySettings';
import { applyDebugAction, isDebugAction } from '../engine/debugActions';
import { DISPLAY_SETTING_KEYS, type DisplaySettings } from '../engine/displaySettings';
import type { ControllerAction } from '../engine/gameController';
import type { GameRules, GameState } from '../engine/gameState';
import { createMockCampaign, createTestGameState } from '../engine/testFactories';
import en from '../locales/en.json';
import he from '../locales/he.json';

const mockChangeLanguage = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: any) => options?.defaultValue || key,
    i18n: {
      language: 'en',
      changeLanguage: mockChangeLanguage
    }
  }),
}));

type ModalProps = Partial<Parameters<typeof SettingsModal>[0]>;

/** Opens the modal on a live game: display settings use the real store, rules the real engine actions. */
function openSettings({ rules, display, guiStyles = ['generated', 'authentic'], ...props }: ModalProps & {
  rules?: Partial<GameRules>;
  display?: Partial<DisplaySettings>;
  guiStyles?: DisplaySettings['guiStyle'][];
} = {}) {
  const campaign = createMockCampaign({ config: { gameRules: { ...display, ...rules }, supportedGuiStyles: guiStyles } });
  const onAction = vi.fn<(action: ControllerAction) => void>();
  const live = {} as { state: GameState; display: DisplaySettings };

  function Session() {
    const [state, setState] = useState(() => createTestGameState(campaign, [{ name: 'Alice', isAi: false }], 'node_low_cost', rules));
    const { displaySettings, changeDisplaySettings } = useDisplaySettings(campaign);
    live.state = state;
    live.display = displaySettings;
    return (
      <SettingsModal
        gameState={state}
        displaySettings={displaySettings}
        onChangeDisplay={changeDisplaySettings}
        onAction={action => {
          onAction(action);
          if (isDebugAction(action)) setState(prev => applyDebugAction(prev, action, campaign));
        }}
        campaign={campaign}
        onClose={() => {}}
        {...props}
      />
    );
  }

  render(<Session />);
  return { live, onAction };
}

const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const isChecked = (testId: string) => screen.getByTestId(testId).querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked;

const makeLogs = (count: number) => Array.from({ length: count }, () => ({ week: 1, event: { key: 'log.outOfTime' } }));

describe('SettingsModal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('offers every display setting exactly once', () => {
    const offered = [...INTERFACE_SETTINGS, ...GRAPHICS_SETTINGS].filter(item => item.kind !== 'rule').map(item => item.key);
    expect(offered.sort()).toEqual([...DISPLAY_SETTING_KEYS].sort());

    openSettings();
    for (const item of [...INTERFACE_SETTINGS, ...GRAPHICS_SETTINGS]) {
      expect(screen.getByTestId(item.testId)).toHaveTextContent(item.title[1]);
    }
  });

  it('has every setting text in both languages', () => {
    const texts = [...INTERFACE_SETTINGS, ...GRAPHICS_SETTINGS].flatMap(item => [
      item.title,
      ...(item.kind === 'choice' ? item.options.map(option => option.description) : [item.on, item.off]),
    ]);
    for (const [key] of texts) {
      expect(en.settings, `en: ${key}`).toHaveProperty(key);
      expect(he.settings, `he: ${key}`).toHaveProperty(key);
    }
  });

  it('does NOT render campaign optional rules or win condition rules', () => {
    openSettings();
    expect(screen.queryByText('Allow Over-Achieving Goals')).not.toBeInTheDocument();
    expect(screen.queryByText('Bypass Doctor Visit if Cash is $0')).not.toBeInTheDocument();
    expect(screen.queryByText('Enable Doctor Visit from Low Relaxation')).not.toBeInTheDocument();
    expect(screen.queryByText('Low Relaxation Threshold')).not.toBeInTheDocument();
  });

  it.each([
    ['setting-enable-animations', 'enableAnimations', 'fastlane_animations'],
    ['setting-type-clerk-text', 'typeClerkText', 'fastlane_type_clerk_text'],
    ['setting-show-item-images', 'showItemImages', 'fastlane_item_images'],
    ['setting-pixelated-sprites', 'pixelatedSprites', 'fastlane_pixelated_sprites'],
    ['setting-remove-character-bg', 'removeCharacterBg', 'fastlane_remove_character_bg'],
    ['setting-authentic-curved-paths', 'authenticCurvedPaths', 'fastlane_curved_board'],
    ['setting-show-window-position-size', 'showWindowPositionSize', 'fastlane_window_position_size'],
    ['setting-allow-window-move-resize', 'allowWindowMoveResize', 'fastlane_window_move_resize'],
  ] as const)('%s switches the display and is remembered, without touching the game', (testId, key, storageKey) => {
    const { live, onAction } = openSettings({ display: { [key]: true } });
    const stateBefore = live.state;
    expect(isChecked(testId)).toBe(true);

    click(testId);
    expect(live.display[key]).toBe(false);
    expect(isChecked(testId)).toBe(false);
    expect(localStorage.getItem(storageKey)).toBe('false');

    click(testId);
    expect(live.display[key]).toBe(true);
    expect(localStorage.getItem(storageKey)).toBe('true');

    expect(onAction).not.toHaveBeenCalled();
    expect(live.state).toBe(stateBefore);
  });

  it.each([
    ['setting-hud-layout', 'hudLayout', 'fastlane_hud_layout', ['auto', 'top', 'side', 'auto']],
    ['setting-work-console-style', 'workConsoleStyle', 'fastlane_work_console_style', ['popup', 'flanking', 'popup']],
    ['setting-gui-style', 'guiStyle', 'fastlane_gui_style', ['generated', 'authentic', 'generated']],
  ] as const)('%s steps through its options', (testId, key, storageKey, [first, ...rest]) => {
    const { live, onAction } = openSettings({ display: { [key]: first } });
    expect(screen.getByTestId(testId)).toHaveTextContent(first.toUpperCase());

    for (const value of rest) {
      click(testId);
      expect(live.display[key]).toBe(value);
      expect(screen.getByTestId(testId)).toHaveTextContent(value.toUpperCase());
      expect(localStorage.getItem(storageKey)).toBe(value);
    }
    expect(onAction).not.toHaveBeenCalled();
  });

  it('disables GUI Presentation Mode when the campaign does not support the authentic style', () => {
    const { live } = openSettings({ guiStyles: ['generated'] });
    expect(screen.getByTestId('setting-gui-style')).toHaveTextContent('N/A');
    expect(screen.getByTestId('setting-gui-style')).toHaveTextContent('not supported by this campaign');

    click('setting-gui-style');
    expect(live.display.guiStyle).toBe('generated');
    expect(localStorage.getItem('fastlane_gui_style')).toBeNull();
  });

  it.each([
    ['setting-helpful-ui', 'helpfulUI'],
    ['setting-use-skills', 'useSkills'],
    ['setting-dynamic-skill-caps', 'dynamicSkillCaps'],
    ['setting-wage-scaled-employability', 'wageScaledEmployability'],
    ['setting-location-probation', 'locationProbation'],
  ] as const)('%s is an engine action because it changes gameplay', (testId, rule) => {
    const { live, onAction } = openSettings({ rules: { [rule]: false } });
    expect(isChecked(testId)).toBe(false);

    click(testId);
    expect(onAction).toHaveBeenLastCalledWith({ type: 'debug_set_rule', rule, value: true });
    expect(live.state.rules[rule]).toBe(true);
    expect(isChecked(testId)).toBe(true);

    click(testId);
    expect(onAction).toHaveBeenLastCalledWith({ type: 'debug_set_rule', rule, value: false });
    expect(live.state.rules[rule]).toBe(false);
  });

  it('folds and expands categories when clicking category headers', () => {
    openSettings();
    expect(screen.getByText('Helpful Interface')).toBeInTheDocument();
    click('category-header-interface');
    expect(screen.queryByText('Helpful Interface')).not.toBeInTheDocument();
    click('category-header-interface');
    expect(screen.getByText('Helpful Interface')).toBeInTheDocument();

    expect(screen.getByText('Crisp Pixel Art')).toBeInTheDocument();
    click('category-header-graphics');
    expect(screen.queryByText('Crisp Pixel Art')).not.toBeInTheDocument();
  });

  it('un-folds a category when navigating to it with its pill', () => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    openSettings({ logs: makeLogs(2), onOpenLog: () => {} });
    expect(screen.getByTestId('pill-goto-interface')).toBeInTheDocument();
    expect(screen.getByTestId('pill-goto-developer')).toBeInTheDocument();

    click('category-header-graphics');
    expect(screen.queryByText('Crisp Pixel Art')).not.toBeInTheDocument();
    click('pill-goto-graphics');
    expect(screen.getByText('Crisp Pixel Art')).toBeInTheDocument();
  });

  it('switches language when language buttons are clicked', () => {
    openSettings();
    click('btn-lang-he');
    expect(mockChangeLanguage).toHaveBeenCalledWith('he');
    click('btn-lang-en');
    expect(mockChangeLanguage).toHaveBeenCalledWith('en');
  });

  it('triggers onOpenLog when View Game Log item is clicked in Developer category', () => {
    const onOpenLog = vi.fn();
    openSettings({ onOpenLog, logs: makeLogs(5) });
    expect(screen.getByTestId('btn-open-game-log')).toHaveTextContent('5');
    click('btn-open-game-log');
    expect(onOpenLog).toHaveBeenCalled();
  });

  it('asks for confirmation before quitting', () => {
    const onQuitGame = vi.fn();
    const onClose = vi.fn();
    openSettings({ onClose, onQuitGame });

    click('btn-quit-game');
    expect(screen.getByTestId('quit-confirm-dialog')).toBeInTheDocument();
    click('btn-cancel-quit');
    expect(screen.queryByTestId('quit-confirm-dialog')).not.toBeInTheDocument();
    expect(onQuitGame).not.toHaveBeenCalled();

    click('btn-quit-game');
    click('btn-confirm-quit');
    expect(onQuitGame).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports toggling full screen layout via header fullscreen button', () => {
    openSettings();
    const modalContent = screen.getByTestId('settings-modal-content');
    expect(modalContent).not.toHaveClass('settings-modal-content--fullscreen');
    click('btn-settings-fullscreen');
    expect(modalContent).toHaveClass('settings-modal-content--fullscreen');
    click('btn-settings-fullscreen');
    expect(modalContent).not.toHaveClass('settings-modal-content--fullscreen');
  });
});
