/**
 * What the home screens show: the state of the apartment, and what each home
 * action would cost and give right now. Pure functions, no React.
 */
import type { TFunction } from 'i18next';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { type GameRules, type PlayerState, collectItemEffects, isPlayerFed } from '../../../engine/gameState';
import { calcKitchenMealParameters, type KitchenMealParameters } from '../../../engine/actions/homeActions';
import { hasWorkingAppliance } from '../../../engine/math/housingMath';
import { isAdvancedStatRules } from '../../../engine/rules';
import { quoteCleaningService } from '../../../engine/quotes';
import {
  calcHousingSpaceCap, calcMaxMess, calcSocializeParameters, calcUsedSpace, roundToResolution
} from '../../../engine/statMath';

const DEFAULT_RELAX_HOURS = 6;
const FULL_CLEAN_HOURS = 3;
/** Mess removed by a full DIY clean, from the worst roll to the best. */
const FULL_CLEAN_RANGE = [2, 6] as const;

interface HomeContext {
  player: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
}

// ── Space and mess ──────────────────────────────────────────────────────────

/** `above` is the threshold of the level; the cleanest one has none. */
export interface MessLevel { icon: string; label: string; color: string; above?: number }

/** From worst to best: the first level whose threshold is exceeded applies. */
const MESS_LEVELS: Array<MessLevel & { above: number }> = [
  { above: 60, icon: '🪰🪰🪳🪳 ☣️', label: 'Biohazard Emergency!', color: '#e74c3c' },
  { above: 50, icon: '🪰🪰🪳🪳', label: 'Severe Cockroach Infestation!', color: '#e74c3c' },
  { above: 40, icon: '🪰🪰🪳', label: 'Pest & Cockroach Swarm!', color: '#e67e22' },
  { above: 30, icon: '🪰🪰', label: 'Fly Swarm Warning!', color: '#e67e22' },
  { above: 20, icon: '🪰', label: 'Flies Appearing!', color: '#f1c40f' },
  { above: 10, icon: '📦📦', label: 'Messy', color: '#f1c40f' },
  { above: 3, icon: '📦', label: 'Minor Mess', color: '#2ecc71' },
];
const SPOTLESS: MessLevel = { icon: '🗑️', label: 'Spotless', color: '#2ecc71' };

export function getMessLevel(mess: number): MessLevel {
  return MESS_LEVELS.find(level => mess > level.above) ?? SPOTLESS;
}

const FRESH_MEALS: Record<FreshMealType, { english: string; gains: string }> = {
  home_cooked: { english: '🍳 Cook Fresh', gains: '+1.5 💪, +2 🧠' },
  microwave: { english: '⚡ Microwave Fresh', gains: '+0.5 💪, +1 🧠' },
  cold_meal: { english: '🥗 Eat Cold', gains: '+0.5 🧠' },
};

/** What the button that prepares a fresh meal says. */
export function labelFreshMeal({ method, hours }: MealOptions['fresh'], t: TFunction, showsGains = false): string {
  const { english, gains } = FRESH_MEALS[method];
  const details = showsGains ? ` • ${gains}` : '';
  return t(`meal.cook_${method}`, { hours, details, defaultValue: `${english} (${hours}h${details})` });
}

export function labelCannedMeal(hours: number, t: TFunction): string {
  return t('meal.eatCanned', { hours, defaultValue: `🥫 Eat Canned (${hours}h • -1 Max 💪, -1 🧠)` });
}

export function translateMessLevel({ above, label }: MessLevel, t: TFunction): string {
  return t(`messLevel.above${above ?? 0}`, { defaultValue: label });
}

export interface SpaceStatus {
  mess: number;
  maxMess: number;
  /** Mess as a share of the most this home can hold. */
  messPercent: number;
  messLevel: MessLevel;
  capacity: number;
  durables: number;
  used: number;
  free: number;
  overflow: number;
  isOvercrowded: boolean;
  /** Shares of the home's capacity. */
  durablesShare: number;
  messShare: number;
}

export function describeSpace({ player, campaign, rules }: HomeContext): SpaceStatus {
  const mess = player.mess || 0;
  const maxMess = rules?.trackMess && campaign?.config.statRules
    ? calcMaxMess(player, campaign.config.statRules, campaign)
    : 100;
  const durables = calcUsedSpace(player, campaign, false);
  const capacity = calcHousingSpaceCap(player, campaign);
  const used = durables + mess;
  const overflow = Math.max(0, used - capacity);
  const shareOfCapacity = (space: number) => (capacity > 0 ? Math.min(100, (space / capacity) * 100) : 0);
  return {
    mess,
    maxMess,
    messPercent: Math.min(100, Math.round((mess / maxMess) * 100)),
    messLevel: getMessLevel(mess),
    capacity,
    durables,
    used,
    free: Math.max(0, capacity - used),
    overflow,
    isOvercrowded: overflow > 0,
    durablesShare: shareOfCapacity(durables),
    messShare: shareOfCapacity(mess),
  };
}

// ── Relaxing ────────────────────────────────────────────────────────────────

export interface RelaxForecast {
  hours: number;
  isDisabled: boolean;
  isFed: boolean;
  physical: number;
  /** Growth of the physical cap, when relaxing at full health. */
  maxPhysical: number;
  isAtFullPhysical: boolean;
  isAtGlobalMaxPhysical: boolean;
  mental: number;
  mess: number;
  /** Classic rules only. */
  relaxation: number;
  firstRelaxHappiness: number;
}

export function forecastRelax({ player, campaign, rules }: HomeContext): RelaxForecast {
  const fullHours = campaign?.config.timeRules?.relaxCost ?? DEFAULT_RELAX_HOURS;
  const isDivisible = !!rules?.proportionalDivisibleActions;
  const hours = player.hoursRemaining > 0 ? Math.min(fullHours, player.hoursRemaining) : 0;
  const isPartial = isDivisible && hours < fullHours;
  const ratio = fullHours > 0 ? hours / fullHours : 1;
  const resolution = rules?.conditionResolution ?? 0.5;
  const scaleCondition = (gain: number) => (isPartial ? Math.max(0.5, roundToResolution(gain * ratio, resolution)) : gain);
  const scaleWhole = (gain: number) => (isPartial ? Math.max(1, Math.round(gain * ratio)) : gain);

  const forecast: RelaxForecast = {
    hours,
    isDisabled: player.hoursRemaining <= 0 || (player.hoursRemaining < fullHours && !rules?.allowPartialHours && !isDivisible),
    isFed: isPlayerFed(player, rules),
    physical: 0,
    maxPhysical: 0,
    isAtFullPhysical: false,
    isAtGlobalMaxPhysical: false,
    mental: 0,
    mess: 0,
    relaxation: 0,
    firstRelaxHappiness: 0,
  };

  if (!rules?.usePhysicalMentalConditions) {
    forecast.relaxation = scaleWhole(campaign?.config.timeRules?.relaxGain ?? 3);
    forecast.firstRelaxHappiness = player.turnFlags?.relaxedThisTurn ? 0 : 2;
    return forecast;
  }

  const statRules = campaign?.config.statRules;
  const baseMess = (statRules && 'relaxMessIncrease' in statRules) ? statRules.relaxMessIncrease : 1;
  if (!forecast.isFed) {
    forecast.physical = scaleCondition(1);
    forecast.mental = scaleCondition(1);
    if (rules.trackMess) forecast.mess = scaleWhole(baseMess);
    return forecast;
  }

  const itemBonus = collectItemEffects(player, campaign, 'on_relax');
  const physical = scaleCondition(1 + Math.floor((player.mentalCondition ?? 50) / 25) + (itemBonus.get('physical') || 0));
  Object.assign(forecast, forecastPhysicalGain(player, campaign, physical, resolution));

  const firstBonus = player.turnFlags?.relaxedThisTurn ? 0 : 2;
  const messPenalty = Math.floor((player.mess || 0) / 5);
  const socialBonus = Math.floor((player.social || 0) / 15);
  forecast.mental = scaleCondition(Math.max(0, firstBonus + 3 - messPenalty) + (itemBonus.get('mental') || 0) + socialBonus);
  if (rules.trackMess) forecast.mess = scaleWhole(baseMess + (itemBonus.get('mess') || 0));
  return forecast;
}

/** Below the player's cap relaxing heals; at the cap it raises the cap instead. */
function forecastPhysicalGain(player: PlayerState, campaign: CampaignBundle | undefined, gain: number, resolution: number) {
  const statRules = isAdvancedStatRules(campaign?.config?.statRules) ? campaign.config.statRules : undefined;
  const current = player.physicalCondition;
  const cap = player.physicalConditionMax ?? statRules?.initialPhysicalMax;
  const globalCap = statRules?.globalMaxPhysicalCondition;
  if (current === undefined || cap === undefined) return { physical: gain };
  if (current < cap) {
    return { physical: Math.min(roundToResolution(cap - current, resolution), gain) };
  }
  const canRaiseCap = globalCap !== undefined && cap < globalCap;
  return {
    physical: 0,
    maxPhysical: canRaiseCap
      ? Math.min(roundToResolution(globalCap - cap, resolution), roundToResolution(gain * 0.5, resolution))
      : 0,
    isAtFullPhysical: true,
    isAtGlobalMaxPhysical: globalCap !== undefined && !canRaiseCap,
  };
}

// ── Cleaning ────────────────────────────────────────────────────────────────

export interface CleanForecast {
  hours: number;
  physicalCost: number;
  minRemoved: number;
  maxRemoved: number;
  isDisabled: boolean;
}

export function forecastClean({ player, campaign, rules }: HomeContext): CleanForecast {
  const statRules = campaign?.config.statRules;
  const fullPhysicalCost = (statRules && 'cleanPhysicalCost' in statRules) ? statRules.cleanPhysicalCost : 1;
  const hours = player.hoursRemaining > 0 ? Math.min(FULL_CLEAN_HOURS, player.hoursRemaining) : FULL_CLEAN_HOURS;
  const ratio = hours / FULL_CLEAN_HOURS;
  const physicalCost = Math.max(0.5, roundToResolution(fullPhysicalCost * ratio, 0.5));
  const isPartial = !!rules?.proportionalDivisibleActions && hours < FULL_CLEAN_HOURS;
  const [minRemoved, maxRemoved] = FULL_CLEAN_RANGE.map(mess => (isPartial ? Math.max(1, Math.round(mess * ratio)) : mess));
  const isTooExhausted = !!rules?.usePhysicalMentalConditions && (player.physicalCondition ?? 50) - physicalCost < 1;
  return {
    hours,
    physicalCost,
    minRemoved,
    maxRemoved,
    isDisabled: (player.mess || 0) <= 0 || player.hoursRemaining <= 0 || isTooExhausted,
  };
}

export interface CleaningServiceOffer { hours: number; price: number; canAfford: boolean; isDisabled: boolean }

export function describeCleaningService({ player, campaign, rules }: HomeContext, economicIndex: number): CleaningServiceOffer {
  const timeRules = campaign?.config.timeRules;
  const hours = (timeRules && 'cleaningServiceCost' in timeRules) ? timeRules.cleaningServiceCost : 1;
  const price = quoteCleaningService({ campaign, rules, economicIndex });
  const canAfford = player.money >= price;
  return {
    hours,
    price,
    canAfford,
    isDisabled: (player.mess || 0) <= 0 || !canAfford || player.hoursRemaining < hours,
  };
}

// ── Kitchen ─────────────────────────────────────────────────────────────────

export type FreshMealType = 'home_cooked' | 'microwave' | 'cold_meal';

export interface MealOptions {
  kitchen: KitchenMealParameters;
  fresh: { units: number; method: FreshMealType; hours: number; canPrepare: boolean };
  canned: { units: number; hours: number; canPrepare: boolean };
}

/** The best meals the player has the time, strength and appliances for. */
export function describeMealOptions(player: PlayerState, campaign?: CampaignBundle): MealOptions {
  const kitchen = calcKitchenMealParameters(player, campaign);
  const hasTimeFor = (hours: number) => player.hoursRemaining >= hours;

  let method: FreshMealType = 'cold_meal';
  let hours = kitchen.coldMealTime;
  if (kitchen.hasStove && (player.physicalCondition ?? 50) >= 1.5 && hasTimeFor(kitchen.homeCookedTime)) {
    method = 'home_cooked';
    hours = kitchen.homeCookedTime;
  } else if (kitchen.hasMicrowave && hasTimeFor(kitchen.microwaveTime)) {
    method = 'microwave';
    hours = kitchen.microwaveTime;
  }

  const freshUnits = player.inventory?.freshFoodUnits || 0;
  const cannedUnits = player.inventory?.cannedFoodUnits || 0;
  return {
    kitchen,
    fresh: { units: freshUnits, method, hours, canPrepare: freshUnits >= 1 && hasTimeFor(hours) },
    canned: { units: cannedUnits, hours: kitchen.cannedTime, canPrepare: cannedUnits >= 1 && hasTimeFor(kitchen.cannedTime) },
  };
}

/** Appliances that work: a broken one keeps nothing cold. */
export interface ColdStorage {
  hasFridge: boolean;
  hasFreezer: boolean;
  /** Fresh food units that keep. In some campaigns a freezer needs a refrigerator to count. */
  capacity: number;
  /** Fresh food units that will spoil at the end of the turn. */
  spoiling: number;
}

export function describeColdStorage(player: PlayerState, campaign?: CampaignBundle): ColdStorage {
  const capacity = player.activeEffects?.['set_food_storage'] ?? 0;
  return {
    hasFridge: hasWorkingAppliance(player, campaign, 'refrigerator'),
    hasFreezer: hasWorkingAppliance(player, campaign, 'freezer'),
    capacity,
    spoiling: Math.max(0, (player.inventory?.freshFoodUnits || 0) - capacity),
  };
}

// ── Everything together ─────────────────────────────────────────────────────

export type HostForecast = ReturnType<typeof calcSocializeParameters>;

export interface HomeStatus {
  space: SpaceStatus;
  relax: RelaxForecast;
  /** Missing when the campaign does not track social life. */
  host?: HostForecast;
  clean: CleanForecast;
  service: CleaningServiceOffer;
  coldStorage: ColdStorage;
}

export function describeHome(context: HomeContext & { economicIndex: number }): HomeStatus {
  const { player, campaign, rules, economicIndex } = context;
  const tracksSocial = rules?.trackSocial && campaign?.config?.timeRules && 'socializeCost' in campaign.config.timeRules;
  return {
    space: describeSpace(context),
    relax: forecastRelax(context),
    host: tracksSocial ? calcSocializeParameters(player, campaign, rules) : undefined,
    clean: forecastClean(context),
    service: describeCleaningService(context, economicIndex),
    coldStorage: describeColdStorage(player, campaign),
  };
}
