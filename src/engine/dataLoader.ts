/**
 * dataLoader.ts — Campaign data parser and validator.
 *
 * Single gateway between raw campaign data files and the engine's typed models.
 */

import {
  type GuiStyle,
  type EventRules,
  type BaseStatRules,
  type AdvancedStatRules,
  type WinCondition,
  type BaseTimeRules,
  type AdvancedTimeRules,
  type BaseEconomyRules,
  type AdvancedEconomyRules,
  type MapRules,
  GAME_RULE_KEYS,
  BASE_TIME_RULE_KEYS,
  ADVANCED_TIME_RULE_KEYS,
  BASE_ECONOMY_RULE_KEYS,
  ADVANCED_ECONOMY_RULE_KEYS,
  BASE_STAT_RULE_KEYS,
  ADVANCED_STAT_RULE_KEYS,
  EVENT_RULE_KEYS,
  MAP_RULE_KEYS,
  requireConfig,
} from './rules';
import { DISPLAY_SETTING_KEYS, type CampaignRules } from './displaySettings';
import defaultCampaigns from '../campaigns/campaigns.json';

// ─── Campaign Data Types ────────────────────────────────────────

export type CampaignFileKey =
  | 'buildings'
  | 'jobs'
  | 'items'
  | 'education'
  | 'housing'
  | 'events'
  | 'stocks'
  | 'map'
  | 'messages'
  | 'weekends'
  | 'synergies';

export interface BaseCampaignConfig {
  versionClass: 'base';
  name: string;
  version: string;
  description: string;
  startingMoney: number;
  winConditions: WinCondition[];
  timeRules: BaseTimeRules;
  economyRules: BaseEconomyRules;
  mapRules: MapRules;
  statRules: BaseStatRules;
  eventRules: EventRules;
  gameRules: CampaignRules;
  baseCampaign?: string;
  replaceFiles?: CampaignFileKey[];
  hasCannedFood?: boolean;
  supportedGuiStyles: GuiStyle[];
}

export interface AdvancedCampaignConfig {
  versionClass: 'advanced';
  name: string;
  version: string;
  description: string;
  startingMoney: number;
  winConditions: WinCondition[];
  timeRules: AdvancedTimeRules;
  economyRules: AdvancedEconomyRules;
  mapRules: MapRules;
  statRules: AdvancedStatRules;
  eventRules: EventRules;
  gameRules: CampaignRules;
  baseCampaign?: string;
  replaceFiles?: CampaignFileKey[];
  hasCannedFood?: boolean;
  supportedGuiStyles: GuiStyle[];
}

export type CampaignConfig = BaseCampaignConfig | AdvancedCampaignConfig;

export type {
  VersionClass,
  GameRules,
  GuiStyle,
  EventRules,
  BaseStatRules,
  AdvancedStatRules,
  StatRules,
  WinCondition,
  BaseTimeRules,
  AdvancedTimeRules,
  TimeRules,
  BaseEconomyRules,
  AdvancedEconomyRules,
  EconomyRules,
  MapRules,
} from './rules';


export interface BuildingInventoryEntry {
  itemId: string;
  priceOverride?: number;
  weeksOverride?: number;
  nameOverride?: string;
  happinessBonusOverride?: number;
  tags?: string[];
}

export interface BuildingDef {
  id: string;
  name: string;
  archetype: string;
  spritePath: string;
  description: string;
  inventory?: BuildingInventoryEntry[];
}

export interface JobRequirements {
  experience: number;
  dependability: number;
  degrees: string[];
  uniform: 'casual' | 'dress' | 'business';
  techSkill?: number;
  mgmtSkill?: number;
}

export interface JobDef {
  id: string;
  title: string;
  locationId: string;
  baseWage: number;
  requirements: JobRequirements;
  perks: string[];
  tags?: string[];
  description?: string;
  /** Optional explicit career tier (1-5) for tieredCareerGoal rule */
  careerTier?: 1 | 2 | 3 | 4 | 5;
}

export type EffectTrigger = 'turn_start' | 'on_relax' | 'on_socialize' | 'continuous' | 'on_purchase';
export type StatTarget = 'physical' | 'physical_max' | 'mental' | 'mental_max' | 'mess' | 'mess_max' | 'social' | 'happiness';
export type EffectOperation = 'ADD' | 'MAX' | 'SET';

export interface ItemEffect {
  trigger: EffectTrigger;
  stat: StatTarget;
  value: number;
  operation?: EffectOperation;
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'appliance' | 'clothes' | 'food' | 'book' | 'ticket' | 'junk' | 'coffee';
  subcategory?: string;
  store?: string;
  basePrice?: number;
  happinessBonus: number;
  lifestyleValue?: number;
  mentalBonus?: number;
  weeks?: number;
  units?: number;
  tags?: string[];
  isFixedPrice?: boolean;
  caffeineUnits?: number;
  effects?: ItemEffect[];
  space?: number;
  description?: string;
}

export interface EducationDef {
  id: string;
  name: string;
  tags?: string[];
  prerequisites: string[];
  baseTuitionFee: number;
  lessonsRequired: number;
  rewards: {
    happiness: number;
    dependability: number;
    maxDepBoost: number;
    maxExpBoost: number;
    maxTechBoost?: number;
    maxMgmtBoost?: number;
  };
}

export interface HousingDef {
  id: string;
  name: string;
  baseRent: number;
  isRobberyImmune: boolean;
  homeNodeId: string;
  description: string;
  lifestyleValue?: number;
  spaceCap?: number;
}

export interface EventDef {
  id: string;
  type: string;
  trigger: string;
  probability?: number;
  severity?: string;
  effects: Record<string, any>;
}

export interface StockDef {
  id: string;
  name: string;
  type: 'fixed' | 'fluctuating';
  basePrice: number;
  minPrice?: number;
  maxPrice?: number;
  sellFeePercent?: number;
}

export interface MapNode {
  id: string;
  x: number;
  y: number;
  buildingId?: string;
  connections: string[];
}

export interface WaypointCoord {
  index: number;
  x: number;
  y: number;
}

export interface MapEdge {
  from: string;
  to: string;
  waypoints: number;
  path?: WaypointCoord[];
}

export interface MapData {
  width: number;
  height: number;
  nodes: MapNode[];
  edges?: MapEdge[];
  authenticNodes?: Record<string, { x: number; y: number }>;
}

export interface WeekendDef {
  ticketWeekends: Record<string, { text: string }>;
  durableWeekends: Record<string, { text: string }>;
  randomWeekends: string[];
}

export interface SynergyEffect {
  type: string;
  value: number;
  operation: 'MAX' | 'ADD' | 'SET';
}

export function getStoreForItem(campaign: { buildings: BuildingDef[] }, itemId: string): string | undefined {
  for (const b of campaign.buildings) {
    if (b.inventory?.some(i => i.itemId === itemId)) return b.id;
  }
  return undefined;
}

/**
 * Collect item IDs stocked across any building inventory in the campaign.
 * Returns null when no building defines inventory entries (e.g. minimal mock bundles).
 */
export function getCampaignShopItemIds(campaign?: { buildings?: BuildingDef[] } | null): Set<string> | null {
  if (!campaign?.buildings) return null;
  const shopItemIds = new Set<string>();
  for (const building of campaign.buildings) {
    for (const entry of building.inventory || []) {
      shopItemIds.add(entry.itemId);
    }
  }
  return shopItemIds.size > 0 ? shopItemIds : null;
}

export interface SynergyDef {
  id: string;
  name: string;
  description?: string;
  requires: string[];
  effects: SynergyEffect[];
}

// ─── Campaign Bundle ────────────────────────────────────────────

export interface CampaignBundle {
  /** Folder name under /campaigns (e.g. `1990_classic_cdrom`). `config.name` is only a display title. */
  id: string;
  config: CampaignConfig;
  buildings: BuildingDef[];
  jobs: JobDef[];
  items: ItemDef[];
  education: EducationDef[];
  housing: HousingDef[];
  events: EventDef[];
  stocks: StockDef[];
  map: MapData;
  messages: Record<string, string>;
  weekends: WeekendDef;
  synergies: SynergyDef[];
  hasCannedFood?: boolean;
  minBaseWage?: number;
  maxBaseWage?: number;
}

// ─── Loader Functions ───────────────────────────────────────────

/**
 * Deep merge utility for merging delta configs on top of a base.
 */
function deepMerge<T>(base: any, delta: any): T {
  if (base === undefined || base === null) return delta as T;
  if (delta === undefined || delta === null) return base as T;

  if (Array.isArray(base) && Array.isArray(delta)) {
    if (delta.some((dItem: any) => dItem && typeof dItem === 'object' && dItem._replace === true)) {
      return delta.filter((dItem: any) => !(dItem && dItem._replace === true)) as unknown as T;
    }

    if (delta.length > 0 && typeof delta[0] === 'object' && delta[0] !== null && 'id' in delta[0]) {
      const merged = [...base];
      for (const dItem of delta) {
        if (typeof dItem === 'object' && dItem !== null && 'id' in dItem) {
          const bIndex = merged.findIndex((bItem: any) => typeof bItem === 'object' && bItem !== null && bItem.id === dItem.id);
          
          if ('_remove' in dItem && dItem._remove === true) {
            if (bIndex !== -1) {
              merged.splice(bIndex, 1);
            }
          } else if (bIndex !== -1) {
            merged[bIndex] = deepMerge(merged[bIndex], dItem);
          } else {
            merged.push(dItem);
          }
        } else {
          merged.push(dItem);
        }
      }
      return merged as unknown as T;
    } else {
      return delta as unknown as T;
    }
  }

  if (typeof base === 'object' && typeof delta === 'object') {
    const merged = { ...base };
    for (const key in delta) {
      if (Object.prototype.hasOwnProperty.call(delta, key)) {
        merged[key] = deepMerge(base[key], delta[key]);
      }
    }
    return merged as T;
  }

  return delta as T;
}

/**
 * Load a single JSON file from a campaign directory.
 */
async function loadJSON<T>(campaignId: string, filename: string, optional: boolean = false): Promise<T | null> {
  const url = `/campaigns/${campaignId}/${filename}`;
  const response = await fetch(url);
  
  if (!response.ok) {
    if (optional && response.status === 404) {
      return null;
    }
    throw new Error(
      `Failed to load campaign data: ${url} (${response.status} ${response.statusText})`
    );
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('text/html')) {
    if (optional) {
      return null;
    }
    throw new Error(
      `Failed to load campaign data: ${url} (Expected JSON, got HTML)`
    );
  }

  return response.json() as Promise<T>;
}

/**
 * Validate that a loaded config has 100% of required fields for its versionClass ('base' or 'advanced').
 */
export function validateConfig(config: unknown): asserts config is CampaignConfig {
  const c = requireConfig(config as Record<string, unknown>, 'config');
  if (typeof c.name !== 'string') throw new Error('config.json: missing "name"');
  if (typeof c.version !== 'string') throw new Error('config.json: missing "version"');
  if (typeof c.description !== 'string') throw new Error('config.json: missing "description"');
  if (c.versionClass !== 'base' && c.versionClass !== 'advanced') {
    throw new Error('config.json: missing or invalid "versionClass" (expected "base" or "advanced")');
  }
  if (typeof c.startingMoney !== 'number') throw new Error('config.json: missing "startingMoney"');
  if (!Array.isArray(c.winConditions)) throw new Error('config.json: missing "winConditions"');
  for (let i = 0; i < c.winConditions.length; i++) {
    const wc = c.winConditions[i] as Record<string, unknown>;
    if (!wc || typeof wc.stat !== 'string' || !wc.stat) {
      throw new Error(`config.json: winConditions[${i}] missing "stat"`);
    }
    if (typeof wc.target !== 'number' || !Number.isFinite(wc.target)) {
      throw new Error(`config.json: winConditions[${i}] missing valid numeric "target"`);
    }
    if (typeof wc.label !== 'string' || !wc.label) {
      throw new Error(`config.json: winConditions[${i}] missing "label"`);
    }
  }
  if (!Array.isArray(c.supportedGuiStyles) || c.supportedGuiStyles.length === 0) {
    throw new Error('config.json: missing "supportedGuiStyles"');
  }

  if (c.replaceFiles !== undefined && !Array.isArray(c.replaceFiles)) {
    throw new Error('config.json: "replaceFiles" must be an array of file keys');
  }

  const tr = requireConfig(c.timeRules as Record<string, unknown>, 'timeRules');
  const er = requireConfig(c.economyRules as Record<string, unknown>, 'economyRules');
  const mr = requireConfig(c.mapRules as Record<string, unknown>, 'mapRules');
  const sr = requireConfig(c.statRules as Record<string, unknown>, 'statRules');
  const evr = requireConfig(c.eventRules as Record<string, unknown>, 'eventRules');
  const gr = requireConfig(c.gameRules as Record<string, unknown>, 'gameRules');

  if (gr.versionClass !== c.versionClass) {
    throw new Error(`config.json: gameRules.versionClass ("${String(gr.versionClass)}") must match versionClass ("${c.versionClass}")`);
  }

  for (const key of [...GAME_RULE_KEYS, ...DISPLAY_SETTING_KEYS]) {
    requireConfig(gr[key], `gameRules.${key}`);
  }

  for (const key of MAP_RULE_KEYS) {
    requireConfig(mr[key], `mapRules.${key}`);
  }

  for (const key of EVENT_RULE_KEYS) {
    requireConfig(evr[key], `eventRules.${key}`);
  }
  const charity = requireConfig(evr.charity as Record<string, unknown>, 'eventRules.charity');
  requireConfig(charity.maxCash, 'eventRules.charity.maxCash');
  requireConfig(charity.maxWealth, 'eventRules.charity.maxWealth');
  requireConfig(charity.wealthMetric, 'eventRules.charity.wealthMetric');

  const timeKeys = c.versionClass === 'advanced' ? ADVANCED_TIME_RULE_KEYS : BASE_TIME_RULE_KEYS;
  for (const key of timeKeys) {
    requireConfig(tr[key], `timeRules.${key}`);
  }

  const economyKeys = c.versionClass === 'advanced' ? ADVANCED_ECONOMY_RULE_KEYS : BASE_ECONOMY_RULE_KEYS;
  for (const key of economyKeys) {
    requireConfig(er[key], `economyRules.${key}`);
  }

  const statKeys = c.versionClass === 'advanced' ? ADVANCED_STAT_RULE_KEYS : BASE_STAT_RULE_KEYS;
  for (const key of statKeys) {
    requireConfig(sr[key], `statRules.${key}`);
  }
}

function validateBundle(bundle: CampaignBundle) {
  validateConfig(bundle.config);
  
  for (const job of bundle.jobs) {
    if (!job.requirements) throw new Error(`Job ${job.id} missing requirements`);
    if (typeof job.requirements.experience !== 'number') throw new Error(`Job ${job.id} missing requirements.experience`);
    if (typeof job.requirements.dependability !== 'number') throw new Error(`Job ${job.id} missing requirements.dependability`);
    if (!Array.isArray(job.requirements.degrees)) throw new Error(`Job ${job.id} missing requirements.degrees`);
    if (typeof job.baseWage !== 'number') throw new Error(`Job ${job.id} missing baseWage`);
  }

  for (const item of bundle.items) {
    if (!item.id || !item.name) throw new Error(`Item missing id or name`);
    if (!item.category) throw new Error(`Item ${item.id} missing category`);
    if (typeof item.happinessBonus !== 'number') throw new Error(`Item ${item.id} missing happinessBonus`);
  }

  for (const house of bundle.housing) {
    if (!house.id || !house.name) throw new Error(`Housing missing id or name`);
    if (typeof house.baseRent !== 'number') throw new Error(`Housing ${house.id} missing baseRent`);
    if (!house.homeNodeId) throw new Error(`Housing ${house.id} missing homeNodeId`);
  }

  for (const edu of bundle.education) {
    if (!edu.id || !edu.name) throw new Error(`Education missing id or name`);
    if (typeof edu.baseTuitionFee !== 'number') throw new Error(`Education ${edu.id} missing baseTuitionFee`);
    if (typeof edu.lessonsRequired !== 'number') throw new Error(`Education ${edu.id} missing lessonsRequired`);
    if (!edu.rewards) throw new Error(`Education ${edu.id} missing rewards`);
    if (typeof edu.rewards.dependability !== 'number') throw new Error(`Education ${edu.id} missing rewards.dependability`);
  }

  for (const b of bundle.buildings) {
    if (!b.id || !b.name) throw new Error(`Building missing id or name`);
  }

  for (const s of bundle.stocks || []) {
    if (!s.id || !s.name) throw new Error(`Stock missing id or name`);
    if (typeof s.basePrice !== 'number' || !Number.isFinite(s.basePrice)) {
      throw new Error(`Stock ${s.id} missing valid basePrice`);
    }
  }

  for (const ev of bundle.events || []) {
    if (!ev.id) throw new Error(`Event missing id`);
  }

  for (const syn of bundle.synergies || []) {
    if (!syn.id || !syn.name) throw new Error(`Synergy missing id or name`);
    if (!Array.isArray(syn.requires)) throw new Error(`Synergy ${syn.id} missing requires array`);
    if (!Array.isArray(syn.effects)) throw new Error(`Synergy ${syn.id} missing effects array`);
  }

  if (bundle.map?.edges) {
    const nodeIds = new Set(bundle.map.nodes.map(n => n.id));
    for (const edge of bundle.map.edges) {
      if (!nodeIds.has(edge.from)) throw new Error(`Map edge from "${edge.from}" does not exist`);
      if (!nodeIds.has(edge.to)) throw new Error(`Map edge to "${edge.to}" does not exist`);
      if (typeof edge.waypoints !== 'number' || edge.waypoints <= 0) {
        throw new Error(`Map edge "${edge.from}" -> "${edge.to}" invalid waypoints`);
      }
    }
  }
}

const campaignCache = new Map<string, CampaignBundle>();

export function clearCampaignCache(): void {
  campaignCache.clear();
}

/**
 * Load and validate an entire campaign bundle.
 *
 * @param campaignId — Folder name under /campaigns/ (e.g., "classic_1990")
 * @returns            Fully typed and validated campaign data
 */
export async function loadCampaign(campaignId: string, visited: Set<string> = new Set()): Promise<CampaignBundle> {
  if (visited.has(campaignId)) {
    throw new Error(`Circular baseCampaign dependency detected involving "${campaignId}"`);
  }
  const cached = campaignCache.get(campaignId);
  if (cached) {
    return structuredClone(cached);
  }

  visited.add(campaignId);
  const config = await loadJSON<CampaignConfig>(campaignId, 'config.json', false);
  if (!config) throw new Error('config.json missing');

  let baseBundle: CampaignBundle | null = null;
  if (config.baseCampaign) {
    baseBundle = await loadCampaign(config.baseCampaign, visited);
  }

  const isDelta = !!baseBundle;

  const [buildings, jobs, items, education, housing, events, stocks, map, messages, weekends, synergies] =
    await Promise.all([
      loadJSON<BuildingDef[]>(campaignId, 'buildings.json', isDelta),
      loadJSON<JobDef[]>(campaignId, 'jobs.json', isDelta),
      loadJSON<ItemDef[]>(campaignId, 'items.json', isDelta),
      loadJSON<EducationDef[]>(campaignId, 'education.json', isDelta),
      loadJSON<HousingDef[]>(campaignId, 'housing.json', isDelta),
      loadJSON<EventDef[]>(campaignId, 'events.json', isDelta),
      loadJSON<StockDef[]>(campaignId, 'stocks.json', isDelta),
      loadJSON<MapData>(campaignId, 'map.json', isDelta),
      loadJSON<Record<string, string>>(campaignId, 'messages.json', true),
      loadJSON<WeekendDef>(campaignId, 'weekends.json', isDelta),
      loadJSON<SynergyDef[]>(campaignId, 'synergies.json', true)
    ]);

  const partialBundle: Partial<CampaignBundle> = { config };
  if (buildings) partialBundle.buildings = buildings;
  if (jobs) partialBundle.jobs = jobs;
  if (items) partialBundle.items = items;
  if (education) partialBundle.education = education;
  if (housing) partialBundle.housing = housing;
  if (events) partialBundle.events = events;
  if (stocks) partialBundle.stocks = stocks;
  if (map) partialBundle.map = map;
  if (messages) partialBundle.messages = messages;
  if (weekends) partialBundle.weekends = weekends;
  if (synergies) partialBundle.synergies = synergies;

  let finalBundle: CampaignBundle;
  if (baseBundle) {
    finalBundle = deepMerge<CampaignBundle>(baseBundle, partialBundle);
    // Only apply replaceFiles declared by THIS child campaign (not inherited from baseCampaign)
    const replaceList = partialBundle.config?.replaceFiles;
    if (Array.isArray(replaceList)) {
      for (const key of replaceList) {
        if (key in partialBundle && (partialBundle as any)[key] !== undefined) {
          (finalBundle as any)[key] = (partialBundle as any)[key];
        }
      }
    }
  } else {
    finalBundle = {
      id: campaignId,
      config,
      buildings: buildings || [],
      jobs: jobs || [],
      items: items || [],
      education: education || [],
      housing: housing || [],
      events: events || [],
      stocks: stocks || [],
      map: map || { width: 0, height: 0, nodes: [] },
      messages: messages || {},
      weekends: weekends || { ticketWeekends: {}, durableWeekends: {}, randomWeekends: [] },
      synergies: synergies || []
    };
  }

  finalBundle.hasCannedFood = finalBundle.config.hasCannedFood ??
    (finalBundle.items || []).some(item => item.subcategory === 'canned');

  const bundleJobs = finalBundle.jobs || [];
  if (bundleJobs.length > 0) {
    finalBundle.minBaseWage = Math.min(...bundleJobs.map(j => j.baseWage));
    finalBundle.maxBaseWage = Math.max(...bundleJobs.map(j => j.baseWage));
  }

  // Identity always comes from the folder that was requested, never from the display name
  finalBundle.id = campaignId;

  validateBundle(finalBundle);

  campaignCache.set(campaignId, structuredClone(finalBundle));

  return finalBundle;
}

export interface CampaignInfo {
  id: string;
  name: string;
  description: string;
}

let availableCampaignsCache: CampaignInfo[] = defaultCampaigns;

export async function loadAvailableCampaigns(): Promise<CampaignInfo[]> {
  try {
    const res = await fetch('/campaigns/campaigns.json');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        availableCampaignsCache = data;
        return data;
      }
    }
  } catch {
    // fallback to cache
  }
  return availableCampaignsCache;
}

/**
 * List available campaigns from the master catalog manifest.
 */
export function getAvailableCampaigns(): CampaignInfo[] {
  return availableCampaignsCache;
}
