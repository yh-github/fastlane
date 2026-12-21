import type { PlayerState, StatModification, MiniGameOption, ParkDecksState } from '../../gameState';
import type { ReducerContext } from '../types';
import { requireAdvancedStatRules, requireConfig } from '../../rules';
import { resolveDecision, type ReplayContext } from '../../replayTypes';
import { roundToResolution, calcMaxSkillCap } from '../../statMath';

export const ARCADE_ENCOUNTER_CARDS: MiniGameOption[] = [
  {
    type: 'arcade_encounter',
    cardId: 'arcade_space_ace',
    title: 'Space Buccaneer High Score',
    description: 'You top the glowing leaderboard and collect a side-bet pot from the crowd.',
    badge: 'High Score',
    icon: '🕹️',
    mentalAmount: 1,
    cashAmount: 5
  },
  {
    type: 'arcade_encounter',
    cardId: 'arcade_beatemup',
    title: 'Co-Op Beat-Em-Up Run',
    description: 'Drop quarters alongside a regular and clear the final boss together.',
    badge: 'Co-Op',
    icon: '🤝',
    socialAmount: 2,
    mentalAmount: 0.5
  },
  {
    type: 'arcade_encounter',
    cardId: 'arcade_pcb_tinker',
    title: 'Dipswitch & Joystick Fix',
    description: 'Pop open the sticky coin door, reseat a microswitch, and get in a sharp run.',
    badge: 'Tinker',
    icon: '🔧',
    techSkillAmount: 0.1,
    mentalAmount: 1
  },
  {
    type: 'arcade_encounter',
    cardId: 'arcade_pinball',
    title: 'Sea-Wolf Pinball Flow',
    description: 'Lock in multiball combos and shake off work stress in total arcade focus.',
    badge: 'Focus',
    icon: '⚡',
    mentalAmount: 1.5
  },
  {
    type: 'arcade_encounter',
    cardId: 'arcade_claw',
    title: 'Pirate Claw Jackpot',
    description: 'Snag a boxed figurine right at the chute and trade it cleanly at the counter.',
    badge: 'Jackpot',
    icon: '🧸',
    cashAmount: 8,
    mentalAmount: 0.5
  },
  {
    type: 'arcade_encounter',
    cardId: 'arcade_crt_tune',
    title: 'CRT Scanline Tune-Up',
    description: 'Dial in a flickering monitor with a regular spectator and chat about hardware.',
    badge: 'Tech Chat',
    icon: '🛠️',
    techSkillAmount: 0.1,
    socialAmount: 1
  }
];

export const ARCADE_GLITCH_CARD: MiniGameOption = {
  type: 'arcade_encounter',
  cardId: 'arcade_coin_jam',
  title: 'Sticky Coin Mech & Tilt',
  description: 'The cabinet eats two extra tokens and resets your run on the last boss.',
  badge: 'Glitch',
  icon: '👾',
  cashAmount: -2,
  mentalAmount: -0.5
};

export const PARK_RELAX_CARDS: MiniGameOption[] = [
  {
    type: 'park_encounter',
    cardId: 'park_chess',
    title: 'Park Chess Match',
    description: 'An elderly grandmaster invites you for a match in the shaded pavilion.',
    badge: 'Mind Game',
    icon: '♟️',
    socialAmount: 2,
    mentalAmount: 1,
    maxMentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'park_dog',
    title: 'Friendly Golden Retriever',
    description: 'An energetic dog fetches a tennis ball and happily nudges your leg.',
    badge: 'Wholesome',
    icon: '🐕',
    socialAmount: 1,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'park_busker',
    title: 'Acoustic Busker',
    description: 'A talented street musician plays soothing melodies beside the fountain.',
    badge: 'Music',
    icon: '🎸',
    mentalAmount: 2
  },
  {
    type: 'park_encounter',
    cardId: 'park_sunbathing',
    title: 'Sunny Meadow Rest',
    description: 'Warm sunshine and a gentle breeze help you completely unwind on the grass.',
    badge: 'Fresh Air',
    icon: '☀️',
    physicalAmount: 1,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'park_dropped_bill',
    title: 'Found Loose Cash',
    description: 'You spot a crisp five-dollar bill tucked under the bench slats.',
    badge: 'Lucky',
    icon: '💵',
    cashAmount: 5,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'park_reading',
    title: 'Reading Under the Oak',
    description: 'You lose yourself in a captivating paperback under a broad ancient oak.',
    badge: 'Literature',
    icon: '📖',
    mentalAmount: 2
  },
  {
    type: 'park_encounter',
    cardId: 'park_duck_pond',
    title: 'Feeding the Ducks',
    description: 'Watching ducklings glide peacefully across the pond brings calm and smiles.',
    badge: 'Nature',
    icon: '🦆',
    socialAmount: 1,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'park_sketch_artist',
    title: 'Street Caricaturist',
    description: 'A friendly student artist sketches a cheerful portrait that makes you laugh.',
    badge: 'Art',
    icon: '🎨',
    socialAmount: 1,
    mentalAmount: 1
  }
];

export const PARK_WORKOUT_CARDS: MiniGameOption[] = [
  {
    type: 'park_encounter',
    cardId: 'workout_runners_high',
    title: "Runner's High",
    description: 'A sudden rush of endorphins dissolves your fatigue during the final stretch.',
    badge: 'Cardio',
    icon: '🏃',
    maxPhysAmount: 1,
    mentalAmount: 2
  },
  {
    type: 'park_encounter',
    cardId: 'workout_paced_runner',
    title: 'Paced by a Veteran',
    description: 'An experienced marathoner matches your pace and shares pacing tips.',
    badge: 'Technique',
    icon: '👟',
    maxPhysAmount: 1,
    socialAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'workout_sprint_intervals',
    title: 'Sprint Intervals',
    description: 'High-intensity bursts push your lactate threshold and explosive conditioning.',
    badge: 'Speed',
    icon: '⚡',
    maxPhysAmount: 1,
    physicalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'workout_calisthenics',
    title: 'Park Calisthenics Routine',
    description: 'Pull-ups and dips on the outdoor fitness bars develop functional strength.',
    badge: 'Strength',
    icon: '🤸',
    maxPhysAmount: 1,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'workout_hill_sprints',
    title: 'Hill Sprints Push',
    description: 'You charge up the steep park hill until your lungs burn. Brutal, but builds peak endurance.',
    badge: 'Endurance',
    icon: '⛰️',
    maxPhysAmount: 2,
    physicalAmount: -3
  },
  {
    type: 'park_encounter',
    cardId: 'workout_stretching_circle',
    title: 'Outdoor Yoga Group',
    description: 'You join a welcoming group for deep breathing and hip openers on the lawn.',
    badge: 'Flexibility',
    icon: '🧘',
    maxPhysAmount: 1,
    socialAmount: 1,
    mentalAmount: 1
  },
  {
    type: 'park_encounter',
    cardId: 'workout_hydration',
    title: 'Chilled Spring Water',
    description: 'Ice-cold artesian water refreshes your body and prevents cramping.',
    badge: 'Vitality',
    icon: '💧',
    maxPhysAmount: 1,
    physicalAmount: 2
  }
];

export const PARK_HAZARD_CARDS: MiniGameOption[] = [
  {
    type: 'park_encounter',
    cardId: 'hazard_persistent_bee',
    title: 'Persistent Bee',
    description: 'A relentless bumblebee buzzes inches from your face and refuses to leave.',
    icon: '🐝',
    mentalAmount: -1
  },
  {
    type: 'park_encounter',
    cardId: 'hazard_picnic_ants',
    title: 'Picnic Ants',
    description: 'A trail of red ants invades your sitting spot and ruins your peace.',
    icon: '🐜',
    mentalAmount: -1
  },
  {
    type: 'park_encounter',
    cardId: 'hazard_dog_poop',
    title: 'Stepped in Dog Mess',
    description: 'An irresponsible pet owner ruined your shoes and completely spoiled your mood.',
    icon: '💩',
    durabilityAmount: -1,
    mentalAmount: -1
  },
  {
    type: 'park_encounter',
    cardId: 'hazard_sudden_squall',
    title: 'Sudden Cold Rain',
    description: 'Dark clouds break with an icy downpour, leaving you shivering.',
    icon: '🌧️',
    physicalAmount: -1
  },
  {
    type: 'park_encounter',
    cardId: 'hazard_boombox',
    title: 'Blasting Boombox',
    description: 'A noisy group cranks distorted bass on a cheap stereo nearby.',
    icon: '📻',
    mentalAmount: -1
  },
  {
    type: 'park_encounter',
    cardId: 'hazard_pickpocket',
    title: 'Sly Pickpocket',
    description: 'A suspicious bump in the crowd tests your alertness.',
    icon: '🦹',
    mentalAmount: -1
  }
];

export const PARK_OUTFIT_MUGGING_CARDS: Record<'dress' | 'business', MiniGameOption> = {
  dress: {
    type: 'park_encounter',
    cardId: 'hazard_outfit_mugging',
    title: 'Flashy Target',
    description: "Your Dress Clothes caught a mugger's eye in the park.",
    icon: '🦹',
    mentalAmount: -1
  },
  business: {
    type: 'park_encounter',
    cardId: 'hazard_outfit_mugging',
    title: 'Prime Target',
    description: 'Your expensive Business Suit drew an opportunistic mugger in the park.',
    icon: '🦹',
    mentalAmount: -1
  }
};

/**
 * Scales a non-zero stat delta by `ratio` rounded to `resolution`,
 * clamping away from zero to at least `±resolution` (e.g. `±0.5`).
 */
export function scaleStatWithMinimum(value: number, ratio: number, resolution: number): number {
  if (value === 0 || ratio >= 1) return value;
  const scaled = roundToResolution(Math.abs(value) * ratio, resolution);
  const clamped = Math.max(resolution, scaled);
  return value > 0 ? clamped : -clamped;
}

/**
 * Scales a non-zero cash delta by `ratio` rounded to whole dollars,
 * clamping away from zero to at least `±1`.
 */
export function scaleCashWithMinimum(value: number, ratio: number): number {
  if (value === 0 || ratio >= 1) return value;
  const rounded = Math.round(Math.abs(value) * ratio);
  const clamped = Math.max(1, rounded);
  return value > 0 ? clamped : -clamped;
}

/**
 * Resolves cash stolen and narrative description for park pickpocket and outfit-mugging cards.
 */
export function resolveParkMuggingCard(
  card: MiniGameOption,
  player: PlayerState,
  outfitTier?: 'dress' | 'business' | null
): MiniGameOption {
  if (player.money >= 150) {
    const stolen = Math.min(100, Math.max(25, Math.floor(player.money * 0.15)));
    if (card.cardId === 'hazard_outfit_mugging') {
      const outfitLabel = outfitTier === 'business' ? 'Business Suit' : 'Dress Clothes';
      return {
        ...card,
        cashAmount: -stolen,
        mentalAmount: -2,
        description: `Wearing your ${outfitLabel} made you an easy mark — a mugger cornered you and lifted $${stolen} cash!`
      };
    }
    return {
      ...card,
      cashAmount: -stolen,
      mentalAmount: -2,
      description: `A pickpocket bumped into you and lifted $${stolen} cash!`
    };
  }

  if (card.cardId === 'hazard_outfit_mugging') {
    const outfitLabel = outfitTier === 'business' ? 'Business Suit' : 'Dress Clothes';
    return {
      ...card,
      cashAmount: 0,
      mentalAmount: -1,
      description: `Your ${outfitLabel} drew a mugger, but they found nothing in your pockets!`
    };
  }

  return {
    ...card,
    cashAmount: 0,
    mentalAmount: -1,
    description: 'A pickpocket bumped into you and found nothing in your pockets!'
  };
}

export function chooseBestParkCard(options: MiniGameOption[]): number {
  let bestIdx = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const score =
      (opt.maxPhysAmount || 0) * 15 +
      (opt.maxMentalAmount || 0) * 15 +
      (opt.techSkillAmount || 0) * 15 +
      (opt.mentalAmount || 0) * 4 +
      (opt.physicalAmount || 0) * 3 +
      (opt.socialAmount || 0) * 2 +
      (opt.cashAmount || 0) * 0.5 +
      (opt.durabilityAmount || 0) * 2;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function applyParkCardEffects(
  player: PlayerState,
  choice: MiniGameOption,
  context: ReducerContext
): { nextPlayer: PlayerState; modifications: StatModification[] } {
  const nextPlayer = structuredClone(player);
  const mods: StatModification[] = [];

  if (choice.cashAmount) {
    nextPlayer.money = Math.max(0, nextPlayer.money + choice.cashAmount);
    mods.push({ stat: 'money', diff: choice.cashAmount });
  }

  if (context.rules.usePhysicalMentalConditions) {
    const statRules = requireAdvancedStatRules(context.campaign.config.statRules);
    const initMaxPhys = requireConfig(statRules.initialPhysicalMax, 'statRules.initialPhysicalMax');
    const defaultMaxMental = requireConfig(statRules.maxMentalCondition, 'statRules.maxMentalCondition');
    const startingPhys = requireConfig(statRules.startingPhysicalCondition, 'statRules.startingPhysicalCondition');
    const startingMental = requireConfig(statRules.startingMentalCondition, 'statRules.startingMentalCondition');
    const minPhys = requireConfig(statRules.minPhysicalCondition, 'statRules.minPhysicalCondition');
    const minMental = requireConfig(statRules.minMentalCondition, 'statRules.minMentalCondition');
    const globalMaxPhys = requireConfig(statRules.globalMaxPhysicalCondition, 'statRules.globalMaxPhysicalCondition');
    const globalMaxMental = requireConfig(statRules.globalMaxMentalCondition, 'statRules.globalMaxMentalCondition');

    if (choice.mentalAmount) {
      const maxMental = nextPlayer.mentalConditionMax ?? defaultMaxMental;
      nextPlayer.mentalCondition = Math.max(minMental, Math.min(maxMental, (nextPlayer.mentalCondition ?? startingMental) + choice.mentalAmount));
      mods.push({ stat: 'mental', diff: choice.mentalAmount });
    }
    if (choice.physicalAmount) {
      const maxPhys = nextPlayer.physicalConditionMax ?? initMaxPhys;
      nextPlayer.physicalCondition = Math.max(minPhys, Math.min(maxPhys, (nextPlayer.physicalCondition ?? startingPhys) + choice.physicalAmount));
      mods.push({ stat: 'physical', diff: choice.physicalAmount });
    }
    if (choice.maxPhysAmount) {
      const curMax = nextPlayer.physicalConditionMax ?? initMaxPhys;
      if (curMax < globalMaxPhys) {
        const gain = Math.min(globalMaxPhys - curMax, choice.maxPhysAmount);
        nextPlayer.physicalConditionMax = curMax + gain;
        mods.push({ stat: 'maxPhysical', diff: gain });
      }
    }
    if (choice.maxMentalAmount) {
      const curMax = nextPlayer.mentalConditionMax ?? defaultMaxMental;
      if (curMax < globalMaxMental) {
        const gain = Math.min(globalMaxMental - curMax, choice.maxMentalAmount);
        nextPlayer.mentalConditionMax = curMax + gain;
        // Persist through recalculatePlayerEffects (which recomputes mentalConditionMax from resilienceBonus)
        nextPlayer.resilienceBonus = (nextPlayer.resilienceBonus || 0) + gain;
        mods.push({ stat: 'maxMental', diff: gain });
      }
    }
  } else {
    if (choice.mentalAmount) {
      nextPlayer.happiness = Math.max(0, Math.min(100, nextPlayer.happiness + choice.mentalAmount));
      mods.push({ stat: 'happiness', diff: choice.mentalAmount });
    }
    if (choice.physicalAmount) {
      nextPlayer.relaxation = Math.max(0, Math.min(100, nextPlayer.relaxation + choice.physicalAmount));
      mods.push({ stat: 'relaxation', diff: choice.physicalAmount });
    }
  }

  if (choice.socialAmount && context.rules.trackSocial) {
    const statRules = requireAdvancedStatRules(context.campaign.config.statRules);
    const minSocial = requireConfig(statRules.minSocial, 'statRules.minSocial');
    const maxSocial = requireConfig(statRules.maxSocial, 'statRules.maxSocial');
    const startingSocial = requireConfig(statRules.startingSocial, 'statRules.startingSocial');
    const conditionRes = context.rules.conditionResolution ?? 0.5;
    nextPlayer.social = Math.max(minSocial, Math.min(maxSocial, roundToResolution((nextPlayer.social ?? startingSocial) + choice.socialAmount, conditionRes)));
    mods.push({ stat: 'social', diff: choice.socialAmount });
  }

  if (choice.techSkillAmount && context.rules.useSkills) {
    const statRules = context.campaign.config.statRules as any;
    const maxTech = statRules
      ? calcMaxSkillCap(nextPlayer, 'skillTech', context.campaign.education || [], statRules, context.rules)
      : 10;
    const curTech = nextPlayer.skillTech || 0;
    const nextTech = Math.min(maxTech, roundToResolution(curTech + choice.techSkillAmount, 0.05));
    const techDiff = roundToResolution(nextTech - curTech, 0.05);
    if (techDiff > 0) {
      nextPlayer.skillTech = nextTech;
      mods.push({ stat: 'skillTech', diff: techDiff });
    }
  }

  if (choice.durabilityAmount && nextPlayer.inventory?.selectedClothes) {
    const sel = nextPlayer.inventory.selectedClothes;
    if (sel === 'casual') {
      nextPlayer.inventory.casualClothesWeeks = Math.max(0, (nextPlayer.inventory.casualClothesWeeks || 0) + choice.durabilityAmount);
    } else if (sel === 'dress') {
      nextPlayer.inventory.dressClothesWeeks = Math.max(0, (nextPlayer.inventory.dressClothesWeeks || 0) + choice.durabilityAmount);
    } else if (sel === 'business') {
      nextPlayer.inventory.businessClothesWeeks = Math.max(0, (nextPlayer.inventory.businessClothesWeeks || 0) + choice.durabilityAmount);
    }
  }

  return { nextPlayer, modifications: mods };
}

export function scaleParkCard(
  card: MiniGameOption,
  ratio: number,
  conditionRes: number = 0.5
): MiniGameOption {
  if (ratio >= 1.0) return card;
  const scaled = structuredClone(card);

  if (scaled.mentalAmount !== undefined && scaled.mentalAmount !== 0) {
    scaled.mentalAmount = scaleStatWithMinimum(scaled.mentalAmount, ratio, conditionRes);
  }
  if (scaled.physicalAmount !== undefined && scaled.physicalAmount !== 0) {
    scaled.physicalAmount = scaleStatWithMinimum(scaled.physicalAmount, ratio, conditionRes);
  }
  if (scaled.maxPhysAmount !== undefined && scaled.maxPhysAmount !== 0) {
    scaled.maxPhysAmount = scaleStatWithMinimum(scaled.maxPhysAmount, ratio, conditionRes);
  }
  if (scaled.maxMentalAmount !== undefined && scaled.maxMentalAmount !== 0) {
    scaled.maxMentalAmount = scaleStatWithMinimum(scaled.maxMentalAmount, ratio, conditionRes);
  }
  if (scaled.socialAmount !== undefined && scaled.socialAmount !== 0) {
    scaled.socialAmount = scaleStatWithMinimum(scaled.socialAmount, ratio, conditionRes);
  }
  if (scaled.cashAmount !== undefined && scaled.cashAmount !== 0) {
    const origCash = scaled.cashAmount;
    scaled.cashAmount = scaleCashWithMinimum(origCash, ratio);
    if ((scaled.cardId === 'hazard_pickpocket' || scaled.cardId === 'hazard_outfit_mugging') && origCash < 0 && scaled.cashAmount !== origCash) {
      scaled.description = scaled.description.replace(`$${Math.abs(origCash)}`, `$${Math.abs(scaled.cashAmount)}`);
    }
  }
  if (scaled.durabilityAmount !== undefined && scaled.durabilityAmount !== 0) {
    scaled.durabilityAmount = Math.min(-1, Math.round(scaled.durabilityAmount * ratio));
  }
  if (scaled.techSkillAmount !== undefined && scaled.techSkillAmount !== 0) {
    scaled.techSkillAmount = Math.max(0.05, roundToResolution(scaled.techSkillAmount * ratio, 0.05));
  }

  return scaled;
}

export function shuffleArray<T>(array: T[], rng: { next: () => number }, replayContext: ReplayContext, seedKey: string): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const roll = resolveDecision(replayContext, `${seedKey}_shuffle_${i}`, () => rng.next());
    const j = Math.floor(roll * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function drawParkCards(
  player: PlayerState,
  deckType: 'relax' | 'workout' | 'hazard',
  count: number,
  context: ReducerContext,
  decisionPrefix: string,
  replayContext?: ReplayContext
): { cards: MiniGameOption[]; updatedDecks: ParkDecksState } {
  const decks: ParkDecksState = player.parkDecks
    ? structuredClone(player.parkDecks)
    : {
        relax: { drawPile: [], discardPile: [] },
        workout: { drawPile: [], discardPile: [] },
        hazard: { drawPile: [], discardPile: [] }
      };

  const deck = decks[deckType];
  const cardPool = (
    deckType === 'relax' ? PARK_RELAX_CARDS :
    deckType === 'workout' ? PARK_WORKOUT_CARDS :
    PARK_HAZARD_CARDS
  );
  const allCardIds = cardPool.map(c => c.cardId!);

  const effectiveReplay: ReplayContext = replayContext ?? {
    inDecisions: context.engineDecisions || [],
    outDecisions: []
  };

  if (deck.drawPile.length < count) {
    let pool = [...deck.discardPile];
    deck.discardPile = [];
    if (pool.length === 0) {
      pool = [...allCardIds];
    }
    const shuffled = shuffleArray(pool, context.rng, effectiveReplay, `${decisionPrefix}_reshuffle_${deckType}`);
    deck.drawPile = [...deck.drawPile, ...shuffled];
  }

  if (deck.drawPile.length < count) {
    const extra = allCardIds.filter(id => !deck.drawPile.includes(id));
    const shuffled = shuffleArray(extra, context.rng, effectiveReplay, `${decisionPrefix}_refill_${deckType}`);
    deck.drawPile = [...deck.drawPile, ...shuffled];
  }

  const drawnIds = deck.drawPile.splice(0, count);
  deck.discardPile.push(...drawnIds);

  const cardMap = new Map<string, MiniGameOption>();
  for (const c of cardPool) {
    cardMap.set(c.cardId!, c);
  }

  const drawnCards: MiniGameOption[] = drawnIds.map(id => {
    let card = structuredClone(cardMap.get(id) || cardPool[0]);
    if (card.cardId === 'hazard_pickpocket') {
      card = resolveParkMuggingCard(card, player);
    }
    return card;
  });

  return { cards: drawnCards, updatedDecks: decks };
}
