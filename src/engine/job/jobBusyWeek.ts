import type { GameRules } from '../rules';

export interface BusyWeekModifiers {
  isActive: boolean;
  wageMultiplier: number;
  workPhysicalBonus: number;
  initiativePhysicalBonus: number;
  workDepBonus: number;
  workExpBonus: number;
  disablesLookBusy: boolean;
}

/**
 * Single source of truth for Busy Week shift modifiers shared between
 * jobShiftExecution and jobShiftSummary.
 */
export function getBusyWeekModifiers(
  rules: Partial<GameRules> | undefined,
  isBusyLocation: boolean
): BusyWeekModifiers {
  const isActive = Boolean(rules?.enableBusyWeeks && isBusyLocation);
  return {
    isActive,
    wageMultiplier: isActive ? 1.15 : 1.0,
    workPhysicalBonus: isActive ? 0.5 : 0,
    initiativePhysicalBonus: isActive ? 0.5 : 0,
    workDepBonus: isActive ? 1.5 : 0,
    workExpBonus: isActive ? 0.5 : 0,
    disablesLookBusy: isActive,
  };
}
