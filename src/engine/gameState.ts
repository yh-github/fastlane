/**
 * gameState.ts — Master game state definition.
 *
 * Central source of truth for all game state types.
 * All state is immutable.
 */

import type { GameRules } from './rules';
import type { DebugQueuedEvent } from './debugEvents';
import type { ItemDef } from './dataLoader';

// ─── Core Game State ────────────────────────────────────────────

export interface GameEvent {
  key: string;
  params?: Record<string, string | number>;
  categories?: string[];
  stockTip?: {
    commodityId: string;
    action: 'buy' | 'sell' | 'hold';
    headlineKey: string;
    detailKey: string;
  };
  modifications?: StatModification[];
}

export interface SectorState {
  /**
   * Momentum / velocity of price change (-3 to +3).
   *
   * Mapping to Sierra SCI bytecode:
   * Sierra's scripts named this variable `index`. In our high-level game state,
   * this is represented as `economicTrend`.
   */
  index: number;

  /**
   * Current price level, centered at baseline 100 (range: 10/70 to 190).
   *
   * Mapping to Sierra SCI bytecode:
   * Sierra's scripts named this variable `reading`. In our high-level game state,
   * the consumer goods reading offset (`reading - 100`) is represented as `economicReading` (and aliased as `economicIndex`).
   */
  reading: number;

  /** Upward mean-reversion flag: 2 = strong bounce imminent, 1 = moderate bounce */
  high: number;
  /** Downward mean-reversion flag: 2 = strong correction imminent, 1 = moderate correction */
  low: number;
  lowerRange?: number;
  upperRange?: number;
  adjustment?: number;
}

export interface EconomySimulationState {
  main: SectorState;        // Overall economy (Risk 4)
  goods: SectorState;       // Consumer goods multiplier (Risk 4)
  investments: SectorState; // Investment sector (Risk 4)
  stocks: {
    gold: SectorState;        // Gold market (Risk 2)
    silver: SectorState;      // Silver market (Risk 2)
    pork: SectorState;        // Pork bellies (Risk 4)
    blueChip: SectorState;    // Blue Chip stocks (Risk 1)
    penny: SectorState;       // Penny stocks (Risk 10)
  };
  lastCrashSeverity?: 'none' | 'minor' | 'moderate' | 'major';
  lastBoom?: boolean;
}

export interface GameState {
  /** Current turn (week) number, 1-indexed */
  turn: number;

  /**
   * Economic Reading (Price Level):
   * Consumer goods price level offset from baseline 100 (-30 to +90).
   * 0 = normal baseline (100% prices), +15 = inflation (125% prices), -15 = deflation (75% prices).
   *
   * Mapping to Sierra SCI bytecode:
   * Corresponds to `gdsIndex.reading - 100`. (In SCI, `reading` is centered at 100).
   *
   * Concept: POSITION — how expensive items and rent are right now.
   */
  economicReading?: number;

  /**
   * Legacy alias for `economicReading`. Kept for backwards compatibility with saved games,
   * replay fixtures, and existing references.
   */
  economicIndex: number;

  /**
   * Economic Trend (Momentum / Velocity):
   * Momentum pushing the economic reading up or down each week (-3 to +3).
   * +3 = soaring/booming rapidly, 0 = stable/stagnant, -3 = plummeting/crashing rapidly.
   *
   * Mapping to Sierra SCI bytecode:
   * Corresponds to `gdsIndex.index`. (In SCI decompilation, Sierra named this momentum property `index`).
   *
   * Concept: VELOCITY — the rate and direction of price level changes next turn.
   */
  economicTrend: number;

  /** Multi-sector authentic economy simulation state */
  economySimulation?: EconomySimulationState;

  /** Items that have expired and are for sale globally */
  pawnShopItemsForSale: PawnedItem[];
  /** All player states */
  players: PlayerState[];
  /** Current game phase */
  phase: GamePhase;
  /** Campaign configuration reference */
  campaignId: string;
  /** Initial game seed for run-level determinism */
  gameSeed?: number;
  /** Seed/State for the deterministic random number generator */
  rngState: number;
  /** Game rules configuration */
  rules: GameRules;
  /** Winner ID */
  winnerId: string | null;
  /** Active debug queue for playtesting forced events */
  debugQueue?: DebugQueuedEvent[];
  /** Locations currently experiencing "All Hands on Deck!" busy weeks */
  busyLocations?: Record<string, boolean>;
  /** Bag of marbles shuffle for busy weeks */
  busyWeeksDeck?: boolean[];
}

export type { DebugEventType, DebugQueuedEvent } from './debugEvents';
export type { GameRules } from './rules';

export type GamePhase =
  | 'setup'         // Pre-game: win condition allocation
  | 'turn-start'    // Processing turn-start events
  | 'playing'       // Player is taking actions
  | 'turn-end'      // End-of-turn processing
  | 'weekend'       // Displaying the end-of-turn summary
  | 'game-over';    // A player has won

// ─── Player State ───────────────────────────────────────────────

export interface PlayerState {
  id: string;
  name: string;
  isAi?: boolean;
  /** Character index (0 = Jones, 1-4 = player characters) */
  characterIndex?: number;

  // ── Time ──
  /** Hours remaining this turn (starts at 60) */
  hoursRemaining: number;

  // ── Finances ──
  /** Cash on hand (vulnerable to robbery) */
  money: number;
  /** Cash in bank account (safe from Wild Willy, vulnerable to Major Market Crash) */
  bankSavings: number;
  /** Outstanding rent debt (garnished from wages) */
  rentDebt: number;
  /** Current bank loan debt */
  loanDebt: number;
  /** Number of times the player has defaulted on a loan */
  timesDefaulted: number;
  /** The absolute week number by which a loan payment must be made */
  loanPaymentDeadline: number;
  /** Loan payments made ahead of the schedule; negative when behind (`exactSierraRules` only) */
  loanPaymentCredits?: number;

  // ── Core Stats ──
  /** Happiness: 0–100. Drives the Happiness goal. */
  happiness: number;
  /** Experience: starts at 10. Required for job applications. Never decreases. */
  experience: number;
  /** Dependability: starts at 20. Decays −3/turn. Required for jobs. */
  dependability: number;
  /** Cumulative max experience boost from degrees */
  degreeExpBoost: number;
  /** Cumulative max dependability boost from degrees */
  degreeDepBoost: number;
  /** Relaxation: hidden stat. Affects robbery chance at home. */
  relaxation: number;
  /** Maximum relaxation ceiling (defaults to 50 in base rules if not specified) */
  relaxationMax?: number;

  // ── Employment & Income ──
  /** Current job ID (null if unemployed) */
  currentJobId: string | null;
  /** Uniform of the last job held, which outlives the job (`exactSierraRules` only) */
  lastUniform?: 'casual' | 'dress' | 'business';
  /** Current job tier (1: Entry, 2: Mid, 3: Apex) */
  currentJobTier?: number;
  /** Current locked-in hourly wage (set at hire, persists through economy changes) */
  currentWage: number;
  /** Number of raises received at current job (resets on job change) */
  raisesAtCurrentJob: number;
  /** Number of turns completed at current job (resets to 0 upon hiring) */
  jobTenure?: number;
  /** Whether the player has earned any income/wages this game (activates wealth goal progress) */
  hasEarnedIncome?: boolean;
  /** Bad luck protection bonus for job openings (0 to 30) */
  noOpeningBonus?: number;

  // ── Housing ──
  /** Current housing tier ID */
  currentHousingId: string;
  /** Rent paid through this week number (4-week cycles) */
  rentPaidUntilWeek: number;
  /** The locked-in base rent price (used if fluctuatingRent is false) */
  currentRentPrice: number;
  /** Whether the player has been granted a rent extension for the current week */
  rentExtensionActive: boolean;
  /** Number of extensions received (affects approval chance) */
  rentExtensionsReceived: number;
  /** Whether rent extensions are permanently denied (due to previous debt) */
  rentExtensionsDeniedPermanently: boolean;
  /** Total on-time or advance rent payments made */
  rentPaymentsMade?: number;
  /** Number of times player asked for rent extension */
  rentExtensionsAsked?: number;
  /** Number of times player asked to renegotiate rent */
  rentRenegotiationsAsked?: number;
  /** Number of rent payments made at the current rent rate (must be >= 1 to renegotiate) */
  rentPaymentsAtCurrentRate?: number;

  // ── Education ──
  /** IDs of completed degrees */
  degrees: string[];
  /** Classes currently being studied (mapped to lessons completed) */
  enrolledClasses: Record<string, number>;
  /** Academic strikes accumulated per enrolled class (3 strikes = course failure) */
  academicStrikes?: Record<string, number>;
  /** Number of prepaid enrollment credits available to enroll in classes */
  enrolledCredits?: number;

  // ── Inventory ──
  inventory: InventoryState;
  /** Number of consecutive turns the player has had no clothes to wear */
  nakedTurns: number;

  // ── Position ──
  /** Current map node ID */
  position: string;

  // ── Win Conditions ──
  /** Player's allotted goal targets (classic: distribute 100 points) */
  goalAllotment: GoalAllotment;
  /** Whether the player has won the game */
  hasWon?: boolean;

  // ── Per-Turn Flags ──
  /** Flags that reset each turn for tracking one-time-per-turn effects */
  turnFlags: TurnFlags;
  /** Notifications or events that occurred over the weekend */
  turnEvents: GameEvent[];
  /** The newspaper headline for this turn */
  newspaperHeadline: GameEvent | null;
  /** The result of the weekend activity processing */
  weekendResult?: WeekendResult;
  /** Turn maintenance stat modifications (decay, mess growth, social) pending weekend display */
  maintenanceModifications?: StatModification[];
  
  // ── Active Effects ──
  /** Calculated effects from synergies and items */
  activeEffects: Record<string, number>;

  // --- Advanced Variation Fields ---
  lifestyle?: number;
  physicalCondition?: number;
  physicalConditionMax?: number;
  minPhysicalCondition?: number;
  mentalCondition?: number;
  mentalConditionMax?: number;
  mentalConditionMin?: number;
  resilienceBonus?: number;
  social?: number;
  mess?: number;
  /** Current nutrition tier for the turn (Advanced Cooking System) */
  nutritionTier?: 'none' | 'canned' | 'fast_food' | 'home_cooked' | 'microwave' | 'cold_meal';
  /** Number of consecutive weeks the player has eaten canned food */
  consecutiveCannedWeeks?: number;
  homeTimeHistory?: number[];
  homeTimeThisTurn?: number;
  workActionsThisTurn?: number;
  studyActionsThisTurn?: number;
  mistakesByLocation?: Record<string, number>;
  depMaxBonus?: number;
  xpMaxBonus?: number;
  innovationCount?: number;
  innovationsByLocation?: Record<string, number>;
  initiativesByLocation?: Record<string, number>;
  workMistakesThisTurn?: number;
  skillTech?: number;
  skillMgmt?: number;
  /** Alias for skillMgmt under the Leadership skill designation */
  skillLeadership?: number;

  /** Current caffeine tolerance score (0-10) for caffeine habit/withdrawal system */
  caffeineTolerance?: number;

  /** Pending mini-game encounter state (e.g. Pawn Shop appraisal dilemma, Show Initiative cards) */
  pendingMiniGame?: MiniGameState | null;
  /** @deprecated Backwards-compatible alias for pendingMiniGame */
  pendingAppraisalDilemma?: MiniGameState | null;

  /** Pending rummaged pawn shop items offered for 1-item purchase */
  pendingPawnRummage?: ItemDef[] | null;

  // ── Alternative Weekend Card System ──
  weekendDecks?: {
    free?: WeekendDeckState;
    cheap: WeekendDeckState;
    medium: WeekendDeckState;
    expensive: WeekendDeckState;
  };
  recentWeekendTiers?: WeekendDeckTier[];
  recentWeekendPicks?: Array<{ tier: WeekendDeckTier; type: string; targetStat?: string }>;
  offeredWeekendCards?: WeekendCard[];

  // ── Park Encounter Decks ──
  parkDecks?: ParkDecksState;
}

export interface ParkDeckState {
  drawPile: string[];
  discardPile: string[];
}

export interface ParkDecksState {
  relax: ParkDeckState;
  workout: ParkDeckState;
  hazard: ParkDeckState;
}

export type WeekendDeckTier = 'free' | 'cheap' | 'medium' | 'expensive';

export interface WeekendDeckState {
  drawPile: string[];
  discardPile: string[];
}

export type WeekendCardType =
  | 'random'
  | 'durable'
  | 'ticket'
  | 'ticket_resale'
  | 'clean'
  | 'rest'
  | 'walk'
  | 'chat'
  | 'study'
  | 'work'
  | 'culture'
  | 'social'
  | 'career'
  | 'sports';

export interface WeekendCard {
  id: string;
  tier: WeekendDeckTier;
  type: WeekendCardType;
  eventKey: string;
  fluff: string;
  titleKey: string;
  icon: string;
  costMin: number;
  costMax: number;
  targetStat?: 'mental' | 'social' | 'dependability' | 'physical' | 'mess';
  potentialBonusMin: number;
  potentialBonusMax: number;
  secondaryStat?: 'mental' | 'social' | 'dependability' | 'physical' | 'mess';
  potentialSecondaryBonusMin?: number;
  potentialSecondaryBonusMax?: number;
  resalePayout?: number;
  ticketCount?: number;
  isSpecial?: boolean;
  specialBonus?: number;
}

export interface StatModificationBreakdown {
  source: string;
  diff: number;
}

export interface StatModification {
  stat: 'money' | 'happiness' | 'mental' | 'physical' | 'dependability' | 'mess' | 'social' | 'relaxation' | 'skillTech' | 'skillMgmt' | 'lifestyle' | 'loanDebt' | 'rentDebt' | string;
  diff: number;
  label?: string;
  breakdown?: StatModificationBreakdown[];
  isCapped?: boolean;
}

export interface WeekendResult {
  event: GameEvent;
  cost: number;
  happinessBonus?: number;
  modifications?: StatModification[];
  activityModifications?: StatModification[];
  maintenanceModifications?: StatModification[];
  chosenCard?: WeekendCard;
  souvenir?: { id: string; name: string; icon: string };
}

// ─── Inventory ──────────────────────────────────────────────────

export interface InventoryState {
  /** The type of clothes the player has currently selected to wear */
  selectedClothes?: 'casual' | 'dress' | 'business' | 'none';
  /** Weeks of casual clothing remaining */
  casualClothesWeeks: number;
  /** Weeks of dress clothing remaining */
  dressClothesWeeks: number;
  /** Weeks of business clothing remaining */
  businessClothesWeeks: number;
  /** Units of fresh food in storage */
  freshFoodUnits: number;
  /** Units of canned shelf-stable food in pantry */
  cannedFoodUnits?: number;
  /** Fast food items purchased this turn (consumed at turn start) */
  fastFoodItems: FastFoodEntry[];
  /** Owned appliance IDs */
  appliances: OwnedAppliance[];
  /** Owned book IDs */
  books: string[];
  /** Event tickets in inventory */
  tickets: TicketInventory;
  /** Number of lottery tickets */
  lotteryTickets: number;
  /** Stock portfolio */
  stocks: StockPortfolio;
  /** Items currently at the pawn shop */
  pawnedItems: PawnedItem[];
  /** Knick-knacks and curios displayed at home */
  knickKnacks?: number;
  /** Tracked individual curios on display at home */
  curios?: OwnedCurio[];
  /** Uninspected curios bought this turn, pending weekend appraisal */
  uninspectedKnickKnacks?: number;
  /** Spare parts for DIY appliance maintenance */
  spareParts?: number;
}

export interface OwnedCurio {
  id: string;
  catalogId: string;
  name: string;
  acquiredWeek: number;
  flavorText?: string;
  icon?: string;
}

export interface MiniGameOption {
  type: 'cash' | 'standing' | 'item' | 'skill' | 'initiative' | 'park_encounter' | 'arcade_encounter';
  title: string;
  description: string;
  cashAmount?: number;
  depAmount?: number;
  mentalAmount?: number;
  techSkillAmount?: number;
  leadershipSkillAmount?: number;
  expAmount?: number;
  standingAmount?: number;
  socialAmount?: number;
  physicalAmount?: number;
  maxPhysAmount?: number;
  maxMentalAmount?: number;
  durabilityAmount?: number;
  cashCost?: number;
  burnoutRisk?: boolean;
  badge?: string;
  icon?: string;
  cardId?: string;
  itemType?: 'knick_knack' | 'spare_parts';
}

export type AppraisalDilemmaOption = MiniGameOption;

export interface MiniGameState {
  gameType?: string;
  itemTitle?: string;
  title?: string;
  subtitle?: string;
  tier?: number;
  locationId?: string;
  hasRedrawn?: boolean;
  options: MiniGameOption[];
}

export type AppraisalDilemmaState = MiniGameState;

export interface FastFoodEntry {
  itemId: string;
  happinessBonus: number;
}

export interface OwnedAppliance {
  id: string;
  /** Price originally paid (affects repair costs) */
  purchasePrice: number;
  /** Where it was bought — affects breakage chance */
  purchaseSource: 'socket_city' | 'z_mart' | 'pawnshop';
  /** Item condition: new (Socket City) or used (Z-Mart / Pawn Shop) */
  condition?: 'new' | 'used';
  /** Whether the appliance is currently broken down */
  isBroken?: boolean;
}

export type GoalAllotment = Record<string, number>;

export interface TicketInventory {
  baseball: number;
  theatre: number;
  concert: number;
}

export interface StockPortfolio {
  /** T-Bills: fixed-price, safe from crashes */
  tBills: number;
  /** Shares of each fluctuating stock (keyed by stock ID) */
  holdings: Record<string, number>;
}

export interface PawnedItem {
  itemId: string;
  originalPrice: number;
  redeemCost: number;
  weekPawned: number;
  ownerId: string;
  purchaseSource?: 'socket_city' | 'z_mart' | 'pawnshop';
  condition?: 'new' | 'used';
  isBroken?: boolean;
}

// ─── Turn Flags ─────────────────────────────────────────────────

export interface TurnFlags {
  relaxedThisTurn?: boolean;
  rentExtensionRefusedThisTurn?: boolean;
  /** Whether the player was hired for a job during this turn */
  hiredThisTurn?: boolean;
  /** Whether the player has eaten this turn (prevents starvation) */
  hasEaten: boolean;
  /** Meal prepared/eaten this turn (Advanced Cooking System) */
  mealPreparedThisTurn?: 'home_cooked' | 'microwave' | 'cold_meal' | 'canned' | 'fast_food';
  /** Whether the player has worked this turn (for dep/exp gain) */
  hasWorked: boolean;
  /** Whether cola/shake happiness was already granted this turn */
  drinkHappinessGranted: boolean;
  /** Whether fast food happiness bonus was already granted this turn */
  fastFoodHappinessGranted: boolean;
  /** Number of coffee cups consumed this turn (for caffeine habit tracking) */
  coffeeCupsThisTurn?: number;
  /** Acute caffeine units consumed this turn (for mistake buffer and overdose checks) */
  caffeineIntake?: number;
  /** Whether fresh food purchase happiness was granted this turn */
  freshFoodHappinessGranted: boolean;
  /** Caffeine hours borrowed from next turn */
  caffeineDebt: number;
  /** Whether the player already asked for an extension this turn */
  askedForExtension: boolean;
  /** Whether the player paid rent or moved this turn (keeps the Rent Office open in the UI) */
  rentPaidThisTurn: boolean;
  /** Building ID entered or interacted with this turn (for departure street mugging checks) */
  enteredBuildingThisTurn?: string;
  /** Whether the player already paid for the broker's time on this visit to the bank (`exactSierraRules` only) */
  metBrokerThisVisit?: boolean;
  /** Kinds of ticket that already cheered the player up this turn (`exactSierraRules` only) */
  ticketKindsEnjoyed?: string[];
  /** Whether the player receives a free newspaper this turn due to an event */
  freeNewspaper: boolean;
  /** Whether the player has read the newspaper this turn */
  readNewspaper?: boolean;
  readNewspaperThisTurn?: boolean;
  /** Whether the player has viewed their weekend summary this turn */
  hasSeenEvents: boolean;
  hasSeenWeekend: boolean;
  /** Loan default warning flag */
  loanDefaultWarning?: boolean;
  /** Loan payable warning flag */
  loanPayableWarning?: boolean;
  /** Whether the player made a loan payment this turn */
  loanPaidThisTurn?: boolean;
  /** Jobs the player was rejected from this turn */
  jobsRejectedThisTurn?: string[];
  /** Whether the book set was completed this turn (for delayBookSetCredit rule) */
  bookSetCompletedThisTurn?: boolean;
  /** Lessons saved by the books and computer owned when the turn began (`exactSierraRules` only) */
  extraCredits?: number;
  /** Whether lottery tickets happiness bonus (+2) was already granted this turn */
  lotteryHappinessGranted?: boolean;
  /** Whether ticket happiness bonus (+2) was already granted this turn */
  ticketHappinessGranted?: boolean;
  /** Number of ticket purchases granting mental bonus this turn (capped up to 4) */
  ticketBonusCount?: number;
  /** Number of times arcade was played this turn */
  arcadePlaysThisTurn?: number;
  /** Total mental condition drops this turn */
  mentalDropsThisTurn?: number;
  /** Locations the player was fired from this turn (causes probation penalty) */
  firedLocationsThisTurn?: string[];
  /** Degrees failed this turn (blocks re-enrollment until next turn) */
  failedClassesThisTurn?: string[];
  /** Work mistakes made this turn */
  workMistakesThisTurn?: number;
  /** Whether curio purchase novelty mental bonus (+1) was already granted this turn */
  curioNoveltyGranted?: boolean;
  /** Number of fast food meals purchased this turn (first is free of time, subsequent cost 1 hour) */
  fastFoodMealsThisTurn?: number;
  /** Number of times player relaxed at home this turn (for cabin fever) */
  homeRelaxesThisTurn?: number;
  /** Whether the player has the Fresh Air morale boost from a park visit */
  hasFreshAir?: boolean;
  /** Number of times player relaxed in park this turn */
  parkRelaxesThisTurn?: number;
  /** Number of times player worked out in park this turn */
  parkWorkoutsThisTurn?: number;
  /** Number of park strolls taken this turn (deprecated alias) */
  parkStrollsThisTurn?: number;
  /** Number of bench rests taken this turn (deprecated alias) */
  parkBenchesThisTurn?: number;
  /** Number of jogs taken this turn (deprecated alias) */
  parkJogsThisTurn?: number;
  /** Whether the player donated blood this turn (max 1 per turn) */
  donatedBloodThisTurn?: boolean;
  /** Whether the player ate at the hospital cafeteria this turn */
  ateHospitalCafeteriaThisTurn?: boolean;
  /** Clothes worn or utilized during the turn */
  clothesWornThisTurn?: Array<'casual' | 'dress' | 'business'>;
  /** Display slot keys of broken/one-off pawn shop items already purchased this turn */
  purchasedPawnStockKeys?: string[];
}

/**
 * Flags a clothing tier as having been worn or utilized during the current turn.
 */
export function markClothesWorn(
  player: PlayerState,
  clothes?: 'casual' | 'dress' | 'business' | 'none'
): PlayerState {
  if (!clothes || clothes === 'none') return player;
  if (!player.turnFlags || player.turnFlags.clothesWornThisTurn === undefined) return player;
  const currentWorn = player.turnFlags.clothesWornThisTurn;
  if (currentWorn.includes(clothes)) return player;
  return {
    ...player,
    turnFlags: {
      ...player.turnFlags,
      clothesWornThisTurn: [...currentWorn, clothes]
    }
  };
}

/**
 * Single source of truth for whether a player is considered fed for the turn
 * (prevents starvation penalties when relaxing or ending the turn).
 */
export function isPlayerFed(player: PlayerState, rules?: GameRules): boolean {
  if (rules?.enableCookingSystem) {
    return Boolean(
      player.turnFlags?.hasEaten ||
      player.turnFlags?.ateHospitalCafeteriaThisTurn
    );
  }
  return Boolean(
    player.turnFlags?.hasEaten ||
    (player.inventory?.freshFoodUnits || 0) > 0 ||
    (player.inventory?.fastFoodItems?.length || 0) > 0 ||
    (player.inventory?.cannedFoodUnits || 0) > 0
  );
}

export interface PlayerConfig {
  name: string;
  isAi: boolean;
  goals: GoalAllotment;
  characterIndex?: number;
}

// ─── Re-exports ─────────────────────────────────────────────────

export * from './stateFactories';
export * from './synergyEngine';
