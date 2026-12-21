// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import i18n from '../../i18n';
import { calculateStatDiffsAndAnimate } from './statDiffTracker';
import type { PlayerState, GameRules } from '../../engine/gameState';

describe('calculateStatDiffsAndAnimate', () => {
  const defaultRules: GameRules = {
    enableAnimations: true,
    trackMess: true,
  } as unknown as GameRules;

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(async () => {
    document.body.innerHTML = '';
    if (i18n.language !== 'en') {
      await i18n.changeLanguage('en');
    }
  });

  it('triggers positive animation and targets home-mess-bar when mess decreases in Home GUI', () => {
    const messBar = document.createElement('div');
    messBar.id = 'home-mess-bar';
    document.body.appendChild(messBar);

    const oldPlayer = { mess: 15 } as PlayerState;
    const newPlayer = { mess: 5 } as PlayerState;
    const triggerAnim = vi.fn();

    const diffStr = calculateStatDiffsAndAnimate(newPlayer, oldPlayer, defaultRules, triggerAnim);

    expect(diffStr).toContain('-10 Mess');
    expect(triggerAnim).toHaveBeenCalledTimes(1);
    const [animType, _content, options] = triggerAnim.mock.calls[0];

    expect(animType).toBe('text');
    expect(options.targetId).toBe('home-mess-bar');
    expect(options.customClass).toBe('anim-positive');
  });

  it('triggers negative animation and targets stat-mess when mess increases outside Home GUI', () => {
    const hudBadge = document.createElement('div');
    hudBadge.id = 'stat-mess';
    document.body.appendChild(hudBadge);

    const oldPlayer = { mess: 5 } as PlayerState;
    const newPlayer = { mess: 7 } as PlayerState;
    const triggerAnim = vi.fn();

    const diffStr = calculateStatDiffsAndAnimate(newPlayer, oldPlayer, defaultRules, triggerAnim);

    expect(diffStr).toContain('+2 Mess');
    expect(triggerAnim).toHaveBeenCalledTimes(1);
    const [animType, _content, options] = triggerAnim.mock.calls[0];

    expect(animType).toBe('text');
    expect(options.targetId).toBe('stat-mess');
    expect(options.customClass).toBe('anim-negative');
  });

  it('does not trigger animation when animations are disabled', () => {
    const rules = { ...defaultRules, enableAnimations: false };
    const oldPlayer = { mess: 10 } as PlayerState;
    const newPlayer = { mess: 0 } as PlayerState;
    const triggerAnim = vi.fn();

    const diffStr = calculateStatDiffsAndAnimate(newPlayer, oldPlayer, rules, triggerAnim);

    expect(diffStr).toContain('-10 Mess');
    expect(triggerAnim).not.toHaveBeenCalled();
  });

  it('tracks physicalConditionMax and mentalConditionMax diffs and animates HUD badges', () => {
    const oldPlayer = {
      physicalCondition: 51,
      physicalConditionMax: 51,
      mentalCondition: 66.5,
      mentalConditionMax: 84,
    } as PlayerState;
    const newPlayer = {
      physicalCondition: 51,
      physicalConditionMax: 52.5,
      mentalCondition: 66.5,
      mentalConditionMax: 85,
    } as PlayerState;
    const triggerAnim = vi.fn();

    const diffStr = calculateStatDiffsAndAnimate(newPlayer, oldPlayer, defaultRules, triggerAnim);

    expect(diffStr).toContain('+1.5 Max Physical');
    expect(diffStr).toContain('+1 Max Mental');
    expect(triggerAnim).toHaveBeenCalledWith('text', '+1.5 Max 💪', {
      targetId: 'stat-physical',
      customClass: 'anim-positive',
    });
    expect(triggerAnim).toHaveBeenCalledWith('text', '+1 Max 🧠', {
      targetId: 'stat-mental',
      customClass: 'anim-positive',
    });

    // Negative Max Physical diff (e.g. fast food)
    const afterFastFood = { ...oldPlayer, physicalConditionMax: 50 } as PlayerState;
    const triggerNeg = vi.fn();
    const negDiffStr = calculateStatDiffsAndAnimate(afterFastFood, oldPlayer, defaultRules, triggerNeg);
    expect(negDiffStr).toContain('-1 Max Physical');
    expect(triggerNeg).toHaveBeenCalledWith('text', '-1 Max 💪', {
      targetId: 'stat-physical',
      customClass: 'anim-negative',
    });
  });

  it('uses localized stat diff labels when language is switched to Hebrew', async () => {
    await i18n.changeLanguage('he');
    const oldPlayer = {
      happiness: 10,
      physicalConditionMax: 50,
      mess: 5,
    } as PlayerState;
    const newPlayer = {
      happiness: 15,
      physicalConditionMax: 51,
      mess: 8,
    } as PlayerState;
    const triggerAnim = vi.fn();

    const diffStr = calculateStatDiffsAndAnimate(newPlayer, oldPlayer, defaultRules, triggerAnim);

    expect(diffStr).toContain('+5 אושר');
    expect(diffStr).toContain('+1 מקסימום גופני');
    expect(diffStr).toContain('+3 בלגן');
    expect(triggerAnim).toHaveBeenCalledWith('text', '+1 מקס׳ 💪', {
      targetId: 'stat-physical',
      customClass: 'anim-positive',
    });
  });
});
