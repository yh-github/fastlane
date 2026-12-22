import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SettingsModal } from './SettingsModal';
import { TEST_BASE_GAME_RULES } from '../engine/testFactories';
import type { GameState } from '../engine/gameState';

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

describe('SettingsModal', () => {
  const dummyGameState: GameState = {
    turn: 1,
    economicIndex: 0,
    economicTrend: 0,
    pawnShopItemsForSale: [],
    players: [],
    phase: 'turn-start',
    campaignId: 'classic',
    rngState: 123,
    rules: { ...TEST_BASE_GAME_RULES, showItemImages: true, enableAnimations: true },
    winnerId: null,
  };

  it('renders Interface & Assistance settings (Helpful Interface, Floating Stat Popups, Show Item Graphics)', () => {
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    expect(screen.getByText('Helpful Interface')).toBeInTheDocument();
    expect(screen.getByText('Floating Stat Popups & Effects')).toBeInTheDocument();
    expect(screen.getByText('Show Item Graphics')).toBeInTheDocument();
    expect(screen.queryByText('Allow Over-Achieving Goals')).not.toBeInTheDocument();
  });

  it('does NOT render campaign optional rules or win condition rules in Settings modal', () => {
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    expect(screen.queryByText('Allow Over-Achieving Goals')).not.toBeInTheDocument();
    expect(screen.queryByText('Bypass Doctor Visit if Cash is $0')).not.toBeInTheDocument();
    expect(screen.queryByText('Enable Doctor Visit from Low Relaxation')).not.toBeInTheDocument();
    expect(screen.queryByText('Low Relaxation Threshold')).not.toBeInTheDocument();
  });

  it('toggles Helpful Interface, Pixelated Sprites, and Remove Background on the single screen', () => {
    let state = { ...dummyGameState };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const { rerender } = render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    // Verify Graphics items are visible on the single screen
    expect(screen.getByText('Crisp Pixel Art')).toBeInTheDocument();
    expect(screen.getByText('Remove Character Background')).toBeInTheDocument();

    // Toggle Helpful Interface (default false -> true)
    const helpfulItem = screen.getByTestId('setting-helpful-ui');
    fireEvent.click(helpfulItem);
    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.helpfulUI).toBe(true);

    // Toggle Pixelated Sprites (default true -> false)
    const pixelatedItem = screen.getByTestId('setting-pixelated-sprites');
    fireEvent.click(pixelatedItem);
    expect(state.rules.pixelatedSprites).toBe(false);

    // Toggle Remove Character Background (starts true by default -> toggles to false)
    const removeBgItem = screen.getByTestId('setting-remove-character-bg');
    fireEvent.click(removeBgItem);
    expect(state.rules.removeCharacterBg).toBe(false);

    // Re-render and verify updated state reflects
    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('Remove Character Background')).toBeInTheDocument();
  });

  it('folds and expands categories when clicking category headers', () => {
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    // Interface items initially visible
    expect(screen.getByText('Helpful Interface')).toBeInTheDocument();

    // Click to fold Interface category
    const interfaceHeader = screen.getByTestId('category-header-interface');
    fireEvent.click(interfaceHeader);

    // Interface items should now be folded/hidden
    expect(screen.queryByText('Helpful Interface')).not.toBeInTheDocument();

    // Click again to expand Interface category
    fireEvent.click(interfaceHeader);
    expect(screen.getByText('Helpful Interface')).toBeInTheDocument();

    // Fold Graphics category
    expect(screen.getByText('Crisp Pixel Art')).toBeInTheDocument();
    const graphicsHeader = screen.getByTestId('category-header-graphics');
    fireEvent.click(graphicsHeader);
    expect(screen.queryByText('Crisp Pixel Art')).not.toBeInTheDocument();
  });

  it('cycles HUD Layout Style through auto -> top -> side -> auto and stores in localStorage', () => {
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, hudLayout: 'auto' as const } };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    const { rerender } = render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    expect(screen.getByText('HUD Layout Style')).toBeInTheDocument();
    expect(screen.getByText('AUTO')).toBeInTheDocument();

    const hudLayoutItem = screen.getByTestId('setting-hud-layout');
    fireEvent.click(hudLayoutItem);

    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.hudLayout).toBe('top');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_hud_layout', 'top');

    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('TOP')).toBeInTheDocument();

    fireEvent.click(hudLayoutItem);
    expect(state.rules.hudLayout).toBe('side');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_hud_layout', 'side');

    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('SIDE')).toBeInTheDocument();

    fireEvent.click(hudLayoutItem);
    expect(state.rules.hudLayout).toBe('auto');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_hud_layout', 'auto');

    setItemSpy.mockRestore();
  });

  it.each([
    ['setting-helpful-ui', 'helpfulUI'],
    ['setting-use-skills', 'useSkills'],
    ['setting-dynamic-skill-caps', 'dynamicSkillCaps'],
    ['setting-wage-scaled-employability', 'wageScaledEmployability'],
    ['setting-location-probation', 'locationProbation'],
  ] as const)('records %s in the replay because it changes gameplay', (testId, rule) => {
    const state = { ...dummyGameState, rules: { ...dummyGameState.rules, [rule]: false } };
    const onRecord = vi.fn();
    render(<SettingsModal gameState={state} setGameState={vi.fn()} onRecordDebugAction={onRecord} onClose={() => {}} />);
    fireEvent.click(screen.getByTestId(testId));
    expect(onRecord).toHaveBeenCalledWith({ type: 'debug_set_rule', rule, value: true });
  });

  it('toggles Management & Technical Skills rule', () => {
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, useSkills: false } };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const { rerender } = render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    const skillsToggle = screen.getByTestId('setting-use-skills');
    expect(skillsToggle).toBeInTheDocument();

    fireEvent.click(skillsToggle);
    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.useSkills).toBe(true);

    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    fireEvent.click(skillsToggle);
    expect(state.rules.useSkills).toBe(false);
  });

  it('toggles Authentic Curved Board and stores in localStorage', () => {
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, authenticCurvedPaths: true } };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    expect(screen.getByText('Authentic Curved Board')).toBeInTheDocument();
    const curvedToggle = screen.getByTestId('setting-authentic-curved-paths');
    fireEvent.click(curvedToggle);

    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.authenticCurvedPaths).toBe(false);
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_curved_board', 'false');

    fireEvent.click(curvedToggle);
    expect(state.rules.authenticCurvedPaths).toBe(true);
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_curved_board', 'true');

    setItemSpy.mockRestore();
  });

  it('switches language when language buttons are clicked', () => {
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    const heBtn = screen.getByTestId('btn-lang-he');
    fireEvent.click(heBtn);
    expect(mockChangeLanguage).toHaveBeenCalledWith('he');

    const enBtn = screen.getByTestId('btn-lang-en');
    fireEvent.click(enBtn);
    expect(mockChangeLanguage).toHaveBeenCalledWith('en');
  });

  it('triggers onOpenLog when View Game Log item is clicked in Developer category', () => {
    const onOpenLog = vi.fn();
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
        onOpenLog={onOpenLog}
        logCount={5}
      />
    );

    const logBtn = screen.getByTestId('btn-open-game-log');
    expect(logBtn).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    fireEvent.click(logBtn);
    expect(onOpenLog).toHaveBeenCalled();
  });

  it('shows Quit button when onQuitGame is provided, opens confirmation dialog, and triggers onQuitGame on confirmation', () => {
    const onQuitGame = vi.fn();
    const onClose = vi.fn();
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={onClose}
        onQuitGame={onQuitGame}
      />
    );

    const quitBtn = screen.getByTestId('btn-quit-game');
    expect(quitBtn).toBeInTheDocument();

    // Clicking quit button opens confirmation dialog
    fireEvent.click(quitBtn);
    expect(screen.getByTestId('quit-confirm-dialog')).toBeInTheDocument();
    expect(onQuitGame).not.toHaveBeenCalled();

    // Clicking cancel closes confirmation dialog without quitting
    const cancelBtn = screen.getByTestId('btn-cancel-quit');
    fireEvent.click(cancelBtn);
    expect(screen.queryByTestId('quit-confirm-dialog')).not.toBeInTheDocument();
    expect(onQuitGame).not.toHaveBeenCalled();

    // Clicking confirm executes onQuitGame and onClose
    fireEvent.click(quitBtn);
    const confirmBtn = screen.getByTestId('btn-confirm-quit');
    fireEvent.click(confirmBtn);
    expect(onQuitGame).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports toggling full screen layout via header fullscreen button', () => {
    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    const modalContent = screen.getByTestId('settings-modal-content');
    expect(modalContent).not.toHaveClass('settings-modal-content--fullscreen');

    const fullscreenBtn = screen.getByTestId('btn-settings-fullscreen');
    expect(fullscreenBtn).toBeInTheDocument();

    // Toggle fullscreen on
    fireEvent.click(fullscreenBtn);
    expect(modalContent).toHaveClass('settings-modal-content--fullscreen');

    // Toggle fullscreen off
    fireEvent.click(fullscreenBtn);
    expect(modalContent).not.toHaveClass('settings-modal-content--fullscreen');
  });

  it('cycles Work Console Style setting between popup and flanking', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, workConsoleStyle: 'popup' as const } };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const { rerender } = render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );

    const workConsoleItem = screen.getByTestId('setting-work-console-style');
    expect(workConsoleItem).toBeInTheDocument();
    expect(screen.getByText('POPUP')).toBeInTheDocument();

    fireEvent.click(workConsoleItem);
    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.workConsoleStyle).toBe('flanking');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_work_console_style', 'flanking');

    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('FLANKING')).toBeInTheDocument();

    fireEvent.click(workConsoleItem);
    expect(state.rules.workConsoleStyle).toBe('popup');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_work_console_style', 'popup');

    setItemSpy.mockRestore();
  });

  it('cycles GUI Presentation Mode setting between generated and authentic when supported', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const mockCampaign = {
      config: { name: '1990_classic_floppy', supportedGuiStyles: ['generated', 'authentic'] }
    } as any;
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, guiStyle: 'generated' as const } };
    const setGameState = vi.fn().mockImplementation((updater) => {
      state = updater(state);
    });

    const { rerender } = render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={() => {}}
      />
    );

    const guiStyleItem = screen.getByTestId('setting-gui-style');
    expect(guiStyleItem).toBeInTheDocument();
    expect(screen.getByText('GENERATED')).toBeInTheDocument();

    fireEvent.click(guiStyleItem);
    expect(setGameState).toHaveBeenCalled();
    expect(state.rules.guiStyle).toBe('authentic');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_gui_style', 'authentic');

    rerender(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('AUTHENTIC')).toBeInTheDocument();

    fireEvent.click(guiStyleItem);
    expect(state.rules.guiStyle).toBe('generated');
    expect(setItemSpy).toHaveBeenCalledWith('fastlane_gui_style', 'generated');

    setItemSpy.mockRestore();
  });

  it('disables GUI Presentation Mode toggle when campaign does not support authentic style', () => {
    const mockCampaign = {
      config: { name: 'advanced', supportedGuiStyles: ['generated'] }
    } as any;
    let state = { ...dummyGameState, rules: { ...dummyGameState.rules, guiStyle: 'generated' as const } };
    const setGameState = vi.fn();

    render(
      <SettingsModal
        gameState={state}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={() => {}}
      />
    );

    const guiStyleItem = screen.getByTestId('setting-gui-style');
    expect(guiStyleItem).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();

    fireEvent.click(guiStyleItem);
    expect(setGameState).not.toHaveBeenCalled();
  });

  it('renders category navigation pills and un-folds category when navigating to it', () => {
    // Mock scrollIntoView
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    render(
      <SettingsModal
        gameState={dummyGameState}
        setGameState={() => {}}
        onClose={() => {}}
        logCount={2}
        onOpenLog={() => {}}
      />
    );

    // Verify navigation pills are present
    const interfacePill = screen.getByTestId('pill-goto-interface');
    const graphicsPill = screen.getByTestId('pill-goto-graphics');
    const developerPill = screen.getByTestId('pill-goto-developer');
    expect(interfacePill).toBeInTheDocument();
    expect(graphicsPill).toBeInTheDocument();
    expect(developerPill).toBeInTheDocument();

    // Fold Graphics category
    const graphicsHeader = screen.getByTestId('category-header-graphics');
    fireEvent.click(graphicsHeader);
    expect(screen.queryByText('Crisp Pixel Art')).not.toBeInTheDocument();

    // Click graphics pill -> should unfold Graphics and call scrollIntoView
    fireEvent.click(graphicsPill);
    expect(screen.getByText('Crisp Pixel Art')).toBeInTheDocument();
  });

  it('renders accessible mobile switch toggles reflecting rules state', () => {
    render(
      <SettingsModal
        gameState={{
          ...dummyGameState,
          rules: {
            ...dummyGameState.rules,
            helpfulUI: true,
            enableAnimations: false,
          }
        }}
        setGameState={() => {}}
        onClose={() => {}}
      />
    );

    const helpfulItem = screen.getByTestId('setting-helpful-ui');
    const helpfulInput = helpfulItem.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(helpfulInput).toBeInTheDocument();
    expect(helpfulInput.checked).toBe(true);

    const animItem = screen.getByTestId('setting-enable-animations');
    const animInput = animItem.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(animInput).toBeInTheDocument();
    expect(animInput.checked).toBe(false);
  });
});

