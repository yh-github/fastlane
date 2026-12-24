import type { GameState, GameEvent } from '../gameState';
import type { CampaignBundle } from '../dataLoader';
import type { Random } from '../../utils/rng';
import { resolveDecision, type ReplayContext } from '../replayTypes';
import {
  fluctuateEconomy,
  createDefaultEconomySimulationState,
  stepEconomySimulation,
  determineNewspaperMover,
  generatePredictiveStockTip
} from '../economyEngine';
import { pickSierraHeadline } from '../sierraRules';
import type { EconomicTurnResult } from './types';

export function processEconomicTurnPhase(
  state: GameState,
  campaign: CampaignBundle,
  rng: Random,
  replay?: ReplayContext
): EconomicTurnResult {
  const econRules = campaign.config.economyRules;
  const eventRules = campaign.config.eventRules;
  const minReading = state.rules.minEconomicReading ?? campaign.config.gameRules.minEconomicReading;
  const isAuthentic = econRules.model === 'authentic_sectors' && (state.economySimulation !== undefined || !(replay?.inDecisions && replay.inDecisions.length > 0));

  if (!isAuthentic) {
    let [newEconomy, newTrend] = fluctuateEconomy(state.economicIndex, state.economicTrend || 0, minReading, rng, replay);

    let crashSeverity: 'none' | 'minor' | 'moderate' | 'major' = 'none';
    let economicBoom = false;
    let currentHeadline: GameEvent | null = null;
    const cancelledGlobalEvents: GameEvent[] = [];

    const debugCrash = state.debugQueue?.find(e => e.type === 'market_crash');
    const debugBoom = state.debugQueue?.find(e => e.type === 'market_boom');

    const crashStartWeek = eventRules.marketCrashStartWeek;
    const crashDivisor = eventRules.marketCrashDivisor;
    const rawCrashThreshold = eventRules.marketCrashThreshold;
    const crashThresholdReading = rawCrashThreshold > 50 ? rawCrashThreshold : rawCrashThreshold + 100;
    const crashThresholdIndex = crashThresholdReading - 100;

    const boomStartWeek = eventRules.economicBoomStartWeek;
    const boomDivisor = eventRules.economicBoomDivisor;
    const rawBoomThreshold = eventRules.economicBoomThreshold;
    const boomThresholdReading = rawBoomThreshold > 50 ? rawBoomThreshold : rawBoomThreshold + 100;
    const boomThresholdIndex = boomThresholdReading - 100;

    if (debugCrash) {
      if (state.turn >= crashStartWeek && newEconomy >= crashThresholdIndex) {
        const forcedSeverity = debugCrash.crashSeverity || (debugCrash as any).crashType || 'moderate';
        crashSeverity = forcedSeverity;
        const trendDrop = -3;
        if (forcedSeverity === 'minor') {
          newEconomy = Math.max(minReading, newEconomy - 15);
          newTrend = -2;
          currentHeadline = { key: 'newspaper.crash_minor' };
        } else if (forcedSeverity === 'moderate') {
          newEconomy = Math.max(minReading, newEconomy - 30);
          newTrend = trendDrop;
          currentHeadline = { key: 'newspaper.crash_moderate' };
        } else {
          newEconomy = Math.max(minReading, newEconomy - 50);
          newTrend = trendDrop;
          currentHeadline = { key: 'newspaper.crash_major' };
        }
      } else {
        cancelledGlobalEvents.push({
          key: 'debug.event_cancelled',
          params: {
            event: 'Market Crash',
            reason: state.turn < crashStartWeek ? `Requires Turn ${crashStartWeek}+` : `Economy must be ≥ ${crashThresholdIndex} (Current: ${newEconomy})`,
          },
        });
      }
    } else if (state.turn >= crashStartWeek && newEconomy >= crashThresholdIndex) {
      const crashChance = 1 / (1 + crashDivisor);
      const crashTriggered = resolveDecision(replay, `market_crash_trigger`, () => rng.next() < crashChance);
      if (crashTriggered) {
        const roll = resolveDecision(replay, `market_crash_roll`, () => rng.next());
        const trendDrop = resolveDecision(replay, `market_crash_trend`, () => Math.floor(rng.next() * 3) - 3);
        
        if (roll < 0.333) {
          crashSeverity = 'minor';
          newEconomy = Math.max(minReading, newEconomy - 15);
          newTrend = -2;
          currentHeadline = { key: 'newspaper.crash_minor' };
        } else if (roll < 0.666) {
          crashSeverity = 'moderate';
          newEconomy = Math.max(minReading, newEconomy - 30);
          newTrend = trendDrop;
          currentHeadline = { key: 'newspaper.crash_moderate' };
        } else {
          crashSeverity = 'major';
          newEconomy = Math.max(minReading, newEconomy - 50);
          newTrend = trendDrop;
          currentHeadline = { key: 'newspaper.crash_major' };
        }
      }
    }

    if (debugBoom && crashSeverity === 'none') {
      if (state.turn >= boomStartWeek && newEconomy <= boomThresholdIndex) {
        economicBoom = true;
        newEconomy = Math.min(90, newEconomy + 6);
        newTrend = 2;
        currentHeadline = { key: 'newspaper.boom' };
      } else {
        cancelledGlobalEvents.push({
          key: 'debug.event_cancelled',
          params: {
            event: 'Economic Boom',
            reason: state.turn < boomStartWeek ? `Requires Turn ${boomStartWeek}+` : `Economy must be ≤ ${boomThresholdIndex} (Current: ${newEconomy})`,
          },
        });
      }
    } else if (crashSeverity === 'none' && newEconomy <= boomThresholdIndex && state.turn >= boomStartWeek) {
      const boomChance = 1 / (1 + boomDivisor);
      const boomTriggered = resolveDecision(replay, `market_boom_trigger`, () => rng.next() < boomChance);
      if (boomTriggered) {
        economicBoom = true;
        newEconomy = Math.min(90, newEconomy + 6);
        newTrend = resolveDecision(replay, `market_boom_trend`, () => Math.floor(rng.next() * 3) + 1);
        currentHeadline = { key: 'newspaper.boom' };
      }
    }

    return {
      newEconomy,
      newTrend,
      crashSeverity,
      economicBoom,
      currentHeadline,
      cancelledGlobalEvents
    };
  }

  // Authentic 8-Sector Multi-Tier Simulation
  const sim = state.economySimulation 
    ? structuredClone(state.economySimulation) 
    : createDefaultEconomySimulationState(econRules, state.economicIndex, state.economicTrend);

  // External override sync: only apply if state.economicIndex or trend was externally changed
  // (e.g. from debug modal or test fixture), avoiding runaway internal feedback loops.
  if (state.economicIndex !== undefined && state.economySimulation && sim.goods.reading !== state.economicIndex + 100) {
    const targetReading = state.economicIndex + 100;
    const diff = targetReading - sim.goods.reading;
    sim.goods.reading = targetReading;
    const minReadingFloor = econRules.minReading ?? (minReading + 100);
    sim.main.reading = Math.max(minReadingFloor, Math.min(190, sim.main.reading + diff));
    sim.investments.reading = Math.max(minReadingFloor, Math.min(190, sim.investments.reading + diff));
  }
  if (state.economicTrend !== undefined && state.economySimulation && sim.goods.index !== state.economicTrend) {
    const diff = state.economicTrend - sim.goods.index;
    sim.goods.index = state.economicTrend;
    sim.main.index = Math.max(-3, Math.min(3, sim.main.index + diff));
    sim.investments.index = Math.max(-3, Math.min(3, sim.investments.index + diff));
  }

  let crashSeverity: 'none' | 'minor' | 'moderate' | 'major' = 'none';
  let economicBoom = false;
  let currentHeadline: GameEvent | null = null;
  const cancelledGlobalEvents: GameEvent[] = [];

  const debugCrash = state.debugQueue?.find(e => e.type === 'market_crash');
  const debugBoom = state.debugQueue?.find(e => e.type === 'market_boom');

  const crashStartWeek = eventRules.marketCrashStartWeek;
  const crashDivisor = eventRules.marketCrashDivisor;
  const rawCrashThreshold = eventRules.marketCrashThreshold;
  const crashThresholdReading = rawCrashThreshold > 50 ? rawCrashThreshold : rawCrashThreshold + 100;
  const crashThresholdIndex = crashThresholdReading - 100;

  const boomStartWeek = eventRules.economicBoomStartWeek;
  const boomDivisor = eventRules.economicBoomDivisor;
  const rawBoomThreshold = eventRules.economicBoomThreshold;
  const boomThresholdReading = rawBoomThreshold > 50 ? rawBoomThreshold : rawBoomThreshold + 100;
  const boomThresholdIndex = boomThresholdReading - 100;

  const currentMainReading = sim.main.reading;
  const currentMainIndex = sim.main.reading - 100;

  if (debugCrash) {
    if (state.turn >= crashStartWeek && currentMainReading >= crashThresholdReading) {
      const forcedSeverity = debugCrash.crashSeverity || (debugCrash as any).crashType || 'moderate';
      crashSeverity = forcedSeverity;
      if (forcedSeverity === 'minor') {
        currentHeadline = { key: 'newspaper.crash_minor' };
      } else if (forcedSeverity === 'moderate') {
        currentHeadline = { key: 'newspaper.crash_moderate' };
      } else {
        currentHeadline = { key: 'newspaper.crash_major' };
      }
    } else {
      cancelledGlobalEvents.push({
        key: 'debug.event_cancelled',
        params: {
          event: 'Market Crash',
          reason: state.turn < crashStartWeek ? `Requires Turn ${crashStartWeek}+` : `Economy must be ≥ ${crashThresholdIndex} (Current: ${currentMainIndex})`,
        },
      });
    }
  } else if (state.turn >= crashStartWeek && currentMainReading >= crashThresholdReading) {
    const crashChance = 1 / (1 + crashDivisor);
    const crashTriggered = resolveDecision(replay, `market_crash_trigger`, () => rng.next() < crashChance);
    if (crashTriggered) {
      const roll = resolveDecision(replay, `market_crash_roll`, () => rng.next());
      if (roll < 0.333) {
        crashSeverity = 'minor';
        currentHeadline = { key: 'newspaper.crash_minor' };
      } else if (roll < 0.666) {
        crashSeverity = 'moderate';
        currentHeadline = { key: 'newspaper.crash_moderate' };
      } else {
        crashSeverity = 'major';
        currentHeadline = { key: 'newspaper.crash_major' };
      }
    }
  }

  if (debugBoom && crashSeverity === 'none') {
    if (state.turn >= boomStartWeek && currentMainReading <= boomThresholdReading) {
      economicBoom = true;
      currentHeadline = { key: 'newspaper.boom' };
    } else {
      cancelledGlobalEvents.push({
        key: 'debug.event_cancelled',
        params: {
          event: 'Economic Boom',
          reason: state.turn < boomStartWeek ? `Requires Turn ${boomStartWeek}+` : `Economy must be ≤ ${boomThresholdIndex} (Current: ${currentMainIndex})`,
        },
      });
    }
  } else if (crashSeverity === 'none' && currentMainReading <= boomThresholdReading && state.turn >= boomStartWeek) {
    const boomChance = 1 / (1 + boomDivisor);
    const boomTriggered = resolveDecision(replay, `market_boom_trigger`, () => rng.next() < boomChance);
    if (boomTriggered) {
      economicBoom = true;
      currentHeadline = { key: 'newspaper.boom' };
    }
  }

  const enableUpsideBonus = !!state.rules.economicUpsideBonus;
  const newSim = stepEconomySimulation(sim, econRules, rng, crashSeverity, economicBoom, replay, enableUpsideBonus);

  const newEconomy = Math.max(minReading, newSim.goods.reading - 100);
  const newTrend = newSim.goods.index;

  if (!currentHeadline && state.rules.exactSierraRules) {
    currentHeadline = pickSierraHeadline(newSim, rng, replay);
  } else if (!currentHeadline) {
    const mover = !state.rules.predictiveNewspaperStockTips ? determineNewspaperMover(newSim) : null;
    if (mover) {
      currentHeadline = { key: mover.moverKey };
    } else {
      const randomHeadlines = [
        "newspaper.random.1",
        "newspaper.random.2",
        "newspaper.random.3",
        "newspaper.random.4"
      ];
      const headlineIdx = resolveDecision(replay, `newspaper_headline_global`, () => Math.floor(rng.next() * randomHeadlines.length));
      currentHeadline = { key: randomHeadlines[headlineIdx] };
    }
  }

  if (state.rules.predictiveNewspaperStockTips) {
    const stockTip = generatePredictiveStockTip(newSim, rng, replay);
    if (stockTip && currentHeadline) {
      currentHeadline.stockTip = stockTip;
    }
  }

  return {
    newEconomy,
    newTrend,
    crashSeverity,
    economicBoom,
    currentHeadline,
    cancelledGlobalEvents,
    newEconomySimulation: newSim,
  };
}
