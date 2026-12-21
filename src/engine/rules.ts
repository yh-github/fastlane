/**
 * rules.ts — Single source of truth for game rules and rule interfaces.
 *
 * This file defines all the configurable rules across campaigns, including
 * explicit Base vs. Advanced tiered rule interfaces and validation key sets.
 */

export type VersionClass = 'base' | 'advanced';
export type ClothesSwitchingRule = 'autoBest' | 'anywhere' | 'homeOrStore' | 'homeOnly';
export type GuiStyle = 'generated' | 'authentic';

/**
 * Checks whether a campaign config, game rules object, or versionClass string belongs to the frozen Base pipeline
 * (Floppy, CD-ROM, QoL Improved).
 */
export function isBaseVersion(target?: { versionClass?: VersionClass } | VersionClass): boolean {
  if (!target) return true;
  const vc = typeof target === 'string' ? target : target.versionClass;
  return vc !== 'advanced';
}

/**
 * Checks whether a campaign config, game rules object, or versionClass string belongs to the Advanced/custom pipeline.
 */
export function isAdvancedVersion(target?: { versionClass?: VersionClass } | VersionClass): boolean {
  if (!target) return false;
  const vc = typeof target === 'string' ? target : target.versionClass;
  return vc === 'advanced';
}

export interface GameRules {
  /**
   * Explicit pipeline classification: 'base' (Floppy, CD-ROM, QoL) or 'advanced' (Advanced and custom variants).
   */
  versionClass: VersionClass;

  /**
   * If true, warns at 1 month rent debt and evicts from apartment at >2 months debt.
   * Classic Floppy/CD-ROM: false (lenient). QoL Improved: false. Advanced: true.
   */
  strictEviction: boolean;

  /**
   * Rent rates adjust dynamically with the economic index.
   * Classic Floppy/CD-ROM: false. QoL Improved: false. Advanced: true.
   */
  fluctuatingRent: boolean;

  /**
   * If true, all clothing types in inventory decay by 1 week every turn. If false, only worn clothing decays.
   * Classic Floppy/CD-ROM: true. QoL Improved: true. Advanced: false.
   */
  clothingDecaysAll: boolean;

  /**
   * Automatically selects and equips the best available clothes in inventory for your job.
   * Classic Floppy/CD-ROM: true. QoL Improved: true. Advanced: false.
   */
  autoEquipBestClothes: boolean;

  /**
   * Policy for switching clothes/wardrobe:
   * - 'autoBest': Automatically equips best available clothes (classic behavior).
   * - 'anywhere': Can change clothes anywhere via inventory.
   * - 'homeOrStore': Can change clothes only when at Home or inside clothing stores.
   * - 'homeOnly': Can change clothes only when at Home.
   */
  clothesSwitching: ClothesSwitchingRule;

  /**
   * Uses the original stock market price calculations.
   * Classic Floppy/CD-ROM: true. QoL Improved: true.
   */
  classicStockMarket: boolean;

  /**
   * Allows studying/working for whatever hours are left even if it is less than a full session.
   * Classic Floppy/CD-ROM: true. QoL Improved: true.
   */
  allowPartialHours: boolean;

  /**
   * Enables mandatory doctor visits if relaxation decays too far.
   * Classic Floppy/CD-ROM: true. QoL Improved: true.
   */
  enableRelaxationDoctor: boolean;

  /**
   * Requires having a job to qualify for a bank loan.
   * In authentic Sierra SCI bytecode, qualification is strictly formula-driven
   * (wage + liquidAssets / 1000 > risk); unemployed players with high savings can qualify.
   * Classic Floppy/CD-ROM: false. QoL Improved: false.
   */
  requireJobForLoan: boolean;

  /**
   * If true, loan payment deadline is rolling (4 weeks after origination/payment)
   * rather than strictly aligned to calendar month boundaries (week 4, 8, 12...).
   * Classic Floppy/CD-ROM: false. QoL Improved: false. Advanced: configurable.
   */
  rollingLoanDeadline: boolean;

  /**
   * If true, displays exact prices, transaction fees, and loan costs in the UI.
   * Classic Floppy/CD-ROM: false. QoL Improved: true.
   */
  helpfulUI: boolean;

  /**
   * Enables money transaction popups and other UI animations.
   * Classic Floppy/CD-ROM: false. QoL Improved: true.
   */
  enableAnimations: boolean;

  /**
   * If true, renders character sprites with nearest-neighbor crisp pixelation.
   * If false, renders with smooth bilinear filtering.
   */
  pixelatedSprites: boolean;

  /**
   * If true, renders character sprites with transparent background instead of solid color.
   */
  removeCharacterBg: boolean;

  /**
   * If true, renders the board using authentic curved sidewalks and non-straight waypoint paths from the original game.
   */
  authenticCurvedPaths: boolean;

  /**
   * Allows progression metrics to go beyond 100% (useful for scoring or AI optimization).
   */
  allowOverAchievingGoals: boolean;

  /**
   * If true, a mandatory doctor visit is bypassed without penalty if you have no cash/savings.
   * Classic Floppy/CD-ROM: true. QoL Improved: true. Advanced: false.
   */
  bypassDoctorIfBroke: boolean;

  /**
   * The relaxation level below which the doctor event triggers.
   * Classic Floppy/CD-ROM: 10. QoL Improved: 10.
   */
  relaxationDoctorThreshold: number;

  /**
   * If true, prevents built-in appliances (like refrigerators) from being stolen during apartment robberies.
   * Classic Floppy/CD-ROM: false. QoL Improved: false.
   */
  protectBuiltInAppliances: boolean;

  /**
   * Allows paying rent manually at any time if you are employed at the same building (the Rent Office).
   * Classic Floppy/CD-ROM: false. QoL Improved: false.
   */
  allowEmployedRentPayment: boolean;

  /**
   * If true, completing a 3-book set requires waiting until the next turn for the lesson discount.
   * Classic Floppy/CD-ROM: true. QoL Improved: false.
   */
  delayBookSetCredit: boolean;

  /**
   * If true, allows eating spoiled/expired food (potentially with happiness penalties).
   */
  allowEatingSpoiledFood: boolean;

  /**
   * Reduces the stat padding given by degrees from +5 to +2 for current and max Dep/Exp.
   */
  reducedDegreeStatBonus: boolean;

  /**
   * ADVANCED: If true, graduation rewards for current Dependability, Max Dependability, and Max Experience
   * scale with prerequisite chain depth: +(depth + 1) instead of the flat +5 bonus.
   */
  depthScaledDegreeBonus: boolean;

  /**
   * Maximum number of courses a player can be concurrently enrolled in.
   * Classic Floppy/CD-ROM: 4.
   */
  maxEnrolledClasses: number;

  /**
   * If true, displays item graphics next to items in menus and inventory.
   */
  showItemImages: boolean;

  /**
   * HUD layout style: 'auto' (automatic detection based on screen orientation), 'side' (modern 2-column sidebar), or 'top' (classic desktop top-bar).
   */
  hudLayout: 'auto' | 'side' | 'top';
  guiStyle: GuiStyle;

  /**
   * ADVANCED: If true, apartment robberies are based on a 4-week moving average of time spent at home.
   */
  useHomeTimeRobbery: boolean;

  /**
   * ADVANCED: If true, the game tracks Physical and Mental Condition separately instead of a single Relaxation stat.
   */
  usePhysicalMentalConditions: boolean;

  /**
   * ADVANCED: If true, tracks Management and Technical skills that boost dependability and experience in management and technical roles.
   */
  useSkills: boolean;

  /**
   * The lowest possible value the economic index (reading) can reach.
   */
  minEconomicReading: number;

  /**
   * ADVANCED: If true, the player starts their turn at their home node.
   */
  turnStartAtHome: boolean;

  /**
   * ADVANCED: If true, tracks 'Mess' at home, allowing cleaning.
   */
  trackMess: boolean;

  /**
   * ADVANCED: If true, tracks Social standing stat (gained from gatherings, fast food, frontline service, etc.).
   */
  trackSocial: boolean;

  /**
   * If true, stolen refrigerators/freezers don't cause immediate food rot on the turn of theft (1-week grace period).
   */
  delayRobberyFoodSpoilage: boolean;

  /**
   * If true, unqualified job applications in early weeks (turns 1-4) return 'No openings' instead of explicit missing requirements.
   * Classic Floppy/CD-ROM: true. QoL / Advanced: false.
   */
  maskEarlyJobRejections: boolean;

  /**
   * ADVANCED: If true, degree education is tracked on a 0-100% continuous progress scale instead of integer classes.
   */
  percentageEducation: boolean;

  /**
   * ADVANCED: If true, continuous/divisible actions (Work, Study, Relax, Clean) scale gains and stamina costs proportionally when hours are below standard cost.
   */
  proportionalDivisibleActions: boolean;

  /**
   * ADVANCED: Step resolution for physical and mental condition scores (default 0.5 for half points).
   */
  conditionResolution: number;

  /**
   * ADVANCED: Decimal resolution for percentage education progress (default 0.1).
   */
  educationResolution: number;

  /**
   * ADVANCED: If true, limits inventory durables and mess by housing space capacity.
   */
  spaceCapping: boolean;

  /**
   * If true, switching to a new job grants +2 Experience immediately.
   * Classic Floppy/CD-ROM: true. Advanced: false.
   */
  grantExpOnJobSwitch: boolean;

  /**
   * ADVANCED: If true, alternative card-based weekend choices are presented instead of automated classic weekend events.
   */
  alternativeWeekends: boolean;

  /**
   * ADVANCED: If true, uses the card-based GUI and visual apartment showcase for Home.
   */
  advancedHomeGUI: boolean;

  /**
   * ADVANCED: If true, uses the card-based GUI and flanking work shift console for workplaces.
   */
  advancedWorkGUI: boolean;

  /**
   * ADVANCED: Work Console GUI style for workplaces ('popup' or 'flanking').
   */
  workConsoleStyle: 'popup' | 'flanking';

  /**
   * QoL & ADVANCED: Adjusts pawn redemption and clearance prices dynamically with the economy to prevent infinite-money same-turn arbitrage.
   */
  preventPawnArbitrage: boolean;

  /**
   * ADVANCED: Appliances break instead of auto-repairing for money, requiring manual repair, service, or disposal.
   */
  advancedMaintenance: boolean;

  /**
   * ADVANCED: If true, displays job archetype tags (Always Hiring, Frontline Service, Technical, etc.) in the Employment Office.
   */
  showJobTags: boolean;

  /**
   * ADVANCED: If true, enables the Dusty Junk Bins & Crates rummage section in the Pawn Shop.
   */
  pawnRummageBins: boolean;

  /**
   * Allows street robbery to happen when leaving the Bank or Black Market upon ending a turn (0 hours left).
   * Classic Floppy/CD-ROM: true. QoL / Advanced: true.
   */
  streetRobberyOnTurnEnd: boolean;

  /**
   * QoL & ADVANCED: If true, the weekly newspaper includes predictive stock market tips and financial column.
   */
  predictiveNewspaperStockTips: boolean;

  /**
   * If true, entering or re-opening the current building location costs the standard building entry time (2 hours).
   * Classic Floppy/CD-ROM: true. QoL / Advanced: false.
   */
  reenterCurrentLocationCost: boolean;

  /**
   * QoL & ADVANCED: Fixes authentic Sierra bytecode typo where market sectors could take downside risk penalties
   * but never received their intended upside risk bonuses when hitting upper range.
   * Classic Floppy/CD-ROM: false. QoL / Advanced: true.
   */
  economicUpsideBonus: boolean;

  /**
   * ADVANCED: If true, skill caps scale dynamically with completed degrees rather than a flat 10 cap.
   */
  dynamicSkillCaps: boolean;

  /**
   * ADVANCED: If true, job hiring probability scales dynamically with normalized wage competition, qualification margin, and domain skills.
   */
  wageScaledEmployability: boolean;

  /**
   * ADVANCED: If true, being fired from a workplace places that location on probation for the remainder of the turn,
   * halving employability odds and preventing immediate re-hiring.
   * Classic Floppy/CD-ROM: false. QoL Improved: false. Advanced: true.
   */
  locationProbation: boolean;

  /**
   * ADVANCED: Consolidates grocery items into a single bulk-order grocery selection (1-12 weeks) and enables ticket multi-buy.
   */
  advancedStores: boolean;

  /**
   * Shows coordinate and dimension readout toolbar on building location windows.
   */
  showWindowPositionSize: boolean;

  /**
   * Allows dragging header and resizing corner handle on building location windows.
   */
  allowWindowMoveResize: boolean;

  /**
   * ADVANCED 2000: Enables coffee drinking (+1 Phys / +2 Mental on 1st cup, +5 Mistake Buffer per cup up to +10) and high-coffee Weekend Sprint cards.
   */
  enableCaffeineSystem: boolean;

  /**
   * ADVANCED 2000: Enables periodic "All Hands on Deck!" busy weeks at fast-food restaurants (e.g. Red Pirate) with surge pay, accelerated XP/Dep, and absentee penalties.
   */
  enableBusyWeeks: boolean;

  /**
   * ADVANCED 2000: Grants hospital employees healthcare coverage (free/discounted doctor visits and enhanced physical bounce-back).
   */
  hospitalEmployeeHealthcare: boolean;

  /**
   * ADVANCED 2000: Enables playing arcade games at arcade-equipped restaurants (e.g. Red Pirate) for quick mental relief and happiness.
   */
  enableArcade: boolean;

  /**
   * ADVANCED 2000: Enables dynamic park interactions (stroll, jog, bench rest), cabin fever from indoor over-relaxation, and outdoor random events.
   */
  enableParkSystem?: boolean;

  /**
   * ADVANCED 2000: Enables weekly meal preparation, stove cooking, microwave prep/thaw bonuses, standalone freezer storage, and eliminates the infinite can exploit.
   */
  enableCookingSystem?: boolean;

  /**
   * ADVANCED: If true, Career goal progress is anchored by the tier/prestige of the job you hold
   * (Tier 1..5 capped at 25/45/65/85/100) plus performance (dependability & raises), rather than raw dependability alone.
   */
  tieredCareerGoal?: boolean;

  /**
   * ADVANCED 2000: Removes early-shift guaranteed +1 Social on frontline_service jobs; shifts 3+ roll a Social-tapered chance for +1 Social.
   */
  nerfFrontlineSocial?: boolean;

  /**
   * ADVANCED 2000: Inflicts -1 Mental stagnation penalty when working standard/coast shifts at a non-fulfilling job whose Experience cap is reached.
   */
  enableSoulCrushingJobs?: boolean;

  /**
   * ADVANCED 2000: Enforces work_work modifier parity, full costs + mistake risk for rushed (<6h) Show Leadership shifts, and tier-scaled initiative mistake risk.
   */
  enableInitiativeRevamp?: boolean;
}

export interface EventRules {
  marketCrashDivisor: number;
  marketCrashThreshold: number;
  marketCrashStartWeek: number;
  economicBoomDivisor: number;
  economicBoomStartWeek: number;
  economicBoomThreshold: number;
  willyRobberyStartWeek: number;
  applianceBreakStartWeek: number;
  charity: {
    maxCash: number;
    maxWealth: number;
    wealthMetric: 'durableValue' | 'netWorth';
  };
}

/**
 * Ensures a required configuration property is defined. Throws an explicit error if missing.
 */
export function requireConfig<T>(value: T | undefined | null, name: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Missing required configuration: ${name}`);
  }
  return value;
}

export interface BaseStatRules {
  startingHappiness: number;
  minHappiness: number;
  maxHappiness: number;
  startingRelaxation: number;
  minRelaxation: number;
  maxRelaxation: number;
  relaxationDecayRate: number;
  relaxationDoctorChance: number;
  startingExperience: number;
  maxExperience: number;
  startingDependability: number;
  maxDependability: number;
  dependabilityWeeklyDecay: number;
  startingCasualClothesWeeks: number;
  /** Tiered Career Goal: max career points per job tier (1-5). Default [25, 45, 65, 85, 100]. */
  careerTierCaps?: [number, number, number, number, number];
  /** Tiered Career Goal: base share of tier cap awarded just for holding the job. Default 0.75. */
  careerBaseShare?: number;
  /** Tiered Career Goal: effective dependability (Dep + raise bonus) needed to reach 100% of tier cap. Default 80. */
  careerPerformanceDepTarget?: number;
  /** Tiered Career Goal: effective dependability bonus per raise at current job. Default 5. */
  careerRaiseBonus?: number;
}

export interface AdvancedStatRules extends BaseStatRules {
  enableAdvancedStats: boolean;
  mentalWarningThreshold: number;
  physicalWarningThreshold: number;
  startingPhysicalCondition: number;
  startingMentalCondition: number;
  minPhysicalCondition: number;
  maxPhysicalCondition: number;
  minMentalCondition: number;
  maxMentalCondition: number;
  globalMaxMentalCondition: number;
  physicalDoctorThreshold: number;
  physicalDoctorChancePerPoint: number;
  doctorVisitPhysicalThreshold: number;
  doctorVisitPhysicalChancePerPoint: number;
  hotTubMaxMessBonus: number;
  lowSpiritsThreshold: number;
  lowSpiritsChancePerPoint: number;
  workGrindThreshold: number;
  workGrindMentalCost: number;
  workGrindPhysicalCost: number;
  workPhysicalCost: number;
  workNormalMentalCost: number;
  workOvertimeThreshold: number;
  workOvertimePhysicalCost: number;
  workOvertimeMentalCost: number;
  studyMentalCost: number;
  studyNormalMentalCost: number;
  studyNormalPhysicalCost: number;
  studyGrindThreshold: number;
  studyGrindMentalCost: number;
  studyGrindPhysicalCost: number;
  studyOvertimeThreshold: number;
  studyOvertimeMentalCost: number;
  studyOvertimePhysicalCost: number;
  resilienceDropThreshold: number;
  cleanPhysicalCost: number;
  initialPhysicalMax: number;
  initialMinPhysical: number;
  globalPhysicalMin: number;
  minMaxPhysical: number;
  globalMessMax: number;
  lowCostMessMax: number;
  securityMessMax: number;
  initialMessMin: number;
  globalMessMin: number;
  startingSocial: number;
  minSocial: number;
  maxSocial: number;
  relaxMessIncrease: number;
  doctorPhysicalBounceBack: number;
  starvationMaxPhysicalPenalty: number;
  lowSpiritsMentalBounceBack: number;
  globalMaxPhysicalCondition: number;
  heavyPhysicalMinRequirement: number;
  mentalMaxBaseValue: number;
  mentalMaxDegreeBonus: number;
  mentalMaxBookLimit: number;
  mentalMaxBookBonus: number;
  mentalMaxComputerBonus: number;
  baseSkillCap: number;
  maxSkillCap: number;
  baseEmployability: number;
  employabilityMarginRate: number;
  employabilityMaxMarginBonus: number;
  maxWageCompetitionPenalty: number;
  employabilitySkillBonusRate: number;
  generalSocialEmployabilityRate: number;
  socialEmployabilityBaseline: number;
  frontlineSocialEmployabilityRate: number;
  tagCompetitionModifiers: Record<string, number>;
  workMistakePhysicalThreshold: number;
  workMistakeHeavyPhysicalThreshold: number;
  workMistakePhysicalChancePerPoint: number;
  workMistakeMentalThreshold: number;
  workMistakeExecutiveMentalThreshold: number;
  workMistakeMentalChancePerPoint: number;
  workMistakeSocialThreshold: number;
  workMistakeFrontlineSocialThreshold: number;
  workMistakeSocialChancePerPoint: number;
  workMistakeExecutiveExpMargin: number;
  workMistakeExecutiveExpChancePerPoint: number;
  workMistakeGrindThresholdBonus: number;
  workMistakeOvertimeThresholdBonus: number;
  workMistakeNewJobExpMargin: number;
  workMistakeNewJobExpChancePerPoint: number;
}

export type StatRules = BaseStatRules | AdvancedStatRules;

export function isAdvancedStatRules(sr?: StatRules): sr is AdvancedStatRules {
  return !!sr && 'enableAdvancedStats' in sr && sr.enableAdvancedStats === true;
}

export function requireAdvancedStatRules(sr?: StatRules): AdvancedStatRules {
  if (!sr) {
    throw new Error('Missing required configuration: AdvancedStatRules expected');
  }
  return sr as AdvancedStatRules;
}

export const DEFAULT_ADVANCED_STAT_RULES: AdvancedStatRules = {
  startingHappiness: 0,
  minHappiness: 0,
  maxHappiness: 100,
  startingRelaxation: 25,
  minRelaxation: 10,
  maxRelaxation: 50,
  relaxationDecayRate: 1,
  relaxMessIncrease: 1,
  relaxationDoctorChance: 0.2,
  startingExperience: 10,
  maxExperience: 100,
  startingDependability: 20,
  maxDependability: 100,
  dependabilityWeeklyDecay: 3,
  startingCasualClothesWeeks: 6,
  careerTierCaps: [25, 45, 65, 85, 100],
  careerBaseShare: 0.75,
  careerPerformanceDepTarget: 80,
  careerRaiseBonus: 5,
  enableAdvancedStats: true,
  mentalWarningThreshold: 20,
  physicalWarningThreshold: 20,
  baseSkillCap: 2.5,
  maxSkillCap: 10,
  baseEmployability: 45,
  employabilityMarginRate: 1,
  employabilityMaxMarginBonus: 40,
  maxWageCompetitionPenalty: 20,
  employabilitySkillBonusRate: 2,
  generalSocialEmployabilityRate: 0.1,
  socialEmployabilityBaseline: 20,
  frontlineSocialEmployabilityRate: 0.5,
  tagCompetitionModifiers: {
    heavy_physical: -5,
    high_downtime: 5,
  },
  workMistakePhysicalThreshold: 10,
  workMistakeHeavyPhysicalThreshold: 20,
  workMistakePhysicalChancePerPoint: 0.025,
  workMistakeMentalThreshold: 10,
  workMistakeExecutiveMentalThreshold: 20,
  workMistakeMentalChancePerPoint: 0.025,
  workMistakeSocialThreshold: 10,
  workMistakeFrontlineSocialThreshold: 20,
  workMistakeSocialChancePerPoint: 0.0125,
  workMistakeExecutiveExpMargin: 20,
  workMistakeExecutiveExpChancePerPoint: 0.005,
  startingSocial: 20,
  minSocial: 1,
  maxSocial: 99,
  startingPhysicalCondition: 50,
  startingMentalCondition: 51,
  minPhysicalCondition: 1,
  maxPhysicalCondition: 100,
  minMentalCondition: 1,
  maxMentalCondition: 85,
  globalMaxMentalCondition: 100,
  physicalDoctorThreshold: 10,
  physicalDoctorChancePerPoint: 0.05,
  doctorVisitPhysicalThreshold: 10,
  doctorVisitPhysicalChancePerPoint: 0.05,
  doctorPhysicalBounceBack: 4,
  starvationMaxPhysicalPenalty: 10,
  lowSpiritsThreshold: 10,
  lowSpiritsChancePerPoint: 0.05,
  lowSpiritsMentalBounceBack: 8,
  workGrindThreshold: 4,
  workGrindPhysicalCost: 1,
  workGrindMentalCost: 1,
  workPhysicalCost: 1,
  workNormalMentalCost: 0,
  workOvertimeThreshold: 8,
  workOvertimePhysicalCost: 2,
  workOvertimeMentalCost: 2,
  studyMentalCost: 1,
  studyNormalMentalCost: 1,
  studyNormalPhysicalCost: 0,
  studyGrindThreshold: 4,
  studyGrindMentalCost: 2,
  studyGrindPhysicalCost: 0,
  studyOvertimeThreshold: 8,
  studyOvertimeMentalCost: 2,
  studyOvertimePhysicalCost: 1,
  resilienceDropThreshold: 3,
  cleanPhysicalCost: 1,
  initialPhysicalMax: 100,
  initialMinPhysical: 3,
  globalPhysicalMin: 1,
  minMaxPhysical: 10,
  globalMaxPhysicalCondition: 100,
  heavyPhysicalMinRequirement: 21,
  hotTubMaxMessBonus: 5,
  globalMessMax: 99,
  lowCostMessMax: 50,
  securityMessMax: 90,
  initialMessMin: 0,
  globalMessMin: 0,
  mentalMaxBaseValue: 86,
  mentalMaxDegreeBonus: 1,
  mentalMaxBookLimit: 3,
  mentalMaxBookBonus: 1,
  mentalMaxComputerBonus: 3,
  workMistakeGrindThresholdBonus: 0,
  workMistakeOvertimeThresholdBonus: 0,
  workMistakeNewJobExpMargin: 0,
  workMistakeNewJobExpChancePerPoint: 0,
};

export interface WinCondition {
  stat: string;
  target: number;
  label: string;
}

export interface BaseTimeRules {
  hoursPerTurn: number;
  buildingEntryCost: number;
  workSessionCost: number;
  studySessionCost: number;
  jobApplicationCost: number;
  relaxCost: number;
  relaxGain: number;
  newspaperCost: number;
  starvationPenalty: number;
  doctorPenalty: number;
  loanCost: number;
  brokerCost: number;
}

export interface AdvancedTimeRules extends BaseTimeRules {
  burnoutPenalty: number;
  cleaningServiceCost: number;
  socializeCost: number;
}

export type TimeRules = BaseTimeRules | AdvancedTimeRules;

export function requireAdvancedTimeRules(tr?: TimeRules): AdvancedTimeRules {
  if (!tr) {
    throw new Error('Missing required configuration: AdvancedTimeRules expected');
  }
  return tr as AdvancedTimeRules;
}

export interface MapRules {
  allowDiagonalMovement: boolean;
  movementCostModel: 'hops' | 'waypoints';
  movementCostPerNode: number;
  stepsPerHour: number;
}

export interface BaseEconomyRules {
  rentGarnishRate: number;
  rentFee: number;
  repairCostMin: number;
  repairCostMax: number;
  pawnPayoutRate: number;
  pawnRedeemRate: number;
  bankTransactionIncrementSmall: number;
  bankTransactionIncrementLarge: number;
  loanPaymentAmount: number;
  loanInterestAmount: number;
  loanPrincipalAmount: number;
  model: 'authentic_sectors' | 'legacy_scalar';
  baselineReading: number;
  minReading: number;
  maxReading: number;
  priceFloorPercent: number;
  priceCeilingPercent: number;
  upwardBounceStrongThreshold: number;
  upwardBounceModerateThreshold: number;
  downwardBounceStrongThreshold: number;
  downwardBounceModerateThreshold: number;
  sectorRisks: Record<string, number>;
  enableUpsideBonus?: boolean;
}

export interface AdvancedEconomyRules extends BaseEconomyRules {
  cleaningServiceBasePrice: number;
  socializeLowCostCashCost: number;
  socializeSecurityCashCost: number;
  socializePenthouseCashCost: number;
  moveFeeMessThreshold: number;
  moveFeeMessRate: number;
  moveFeeDurableRate: number;
}

export type EconomyRules = BaseEconomyRules | AdvancedEconomyRules;

export function requireAdvancedEconomyRules(er?: EconomyRules): AdvancedEconomyRules {
  if (!er) {
    throw new Error('Missing required configuration: AdvancedEconomyRules expected');
  }
  return er as AdvancedEconomyRules;
}

/**
 * Resolves the active clothes switching rule from validated GameRules.
 */
export function getClothesSwitchingRule(rules?: Partial<GameRules>): ClothesSwitchingRule {
  if (!rules) return 'autoBest';
  if (rules.autoEquipBestClothes === false && (!rules.clothesSwitching || rules.clothesSwitching === 'autoBest')) {
    return 'anywhere';
  }
  return rules.clothesSwitching ?? 'autoBest';
}

export const GAME_RULE_KEYS: readonly (keyof GameRules)[] = [
  'versionClass',
  'strictEviction',
  'fluctuatingRent',
  'clothingDecaysAll',
  'autoEquipBestClothes',
  'clothesSwitching',
  'classicStockMarket',
  'allowPartialHours',
  'enableRelaxationDoctor',
  'requireJobForLoan',
  'rollingLoanDeadline',
  'helpfulUI',
  'enableAnimations',
  'pixelatedSprites',
  'removeCharacterBg',
  'authenticCurvedPaths',
  'allowOverAchievingGoals',
  'bypassDoctorIfBroke',
  'relaxationDoctorThreshold',
  'protectBuiltInAppliances',
  'allowEmployedRentPayment',
  'delayBookSetCredit',
  'allowEatingSpoiledFood',
  'reducedDegreeStatBonus',
  'depthScaledDegreeBonus',
  'maxEnrolledClasses',
  'showItemImages',
  'hudLayout',
  'guiStyle',
  'useHomeTimeRobbery',
  'usePhysicalMentalConditions',
  'useSkills',
  'minEconomicReading',
  'turnStartAtHome',
  'trackMess',
  'trackSocial',
  'delayRobberyFoodSpoilage',
  'maskEarlyJobRejections',
  'percentageEducation',
  'proportionalDivisibleActions',
  'conditionResolution',
  'educationResolution',
  'spaceCapping',
  'grantExpOnJobSwitch',
  'alternativeWeekends',
  'advancedHomeGUI',
  'advancedWorkGUI',
  'workConsoleStyle',
  'preventPawnArbitrage',
  'advancedMaintenance',
  'showJobTags',
  'pawnRummageBins',
  'streetRobberyOnTurnEnd',
  'predictiveNewspaperStockTips',
  'reenterCurrentLocationCost',
  'economicUpsideBonus',
  'dynamicSkillCaps',
  'wageScaledEmployability',
  'locationProbation',
  'advancedStores',
  'showWindowPositionSize',
  'allowWindowMoveResize',
  'enableCaffeineSystem',
  'enableBusyWeeks',
  'hospitalEmployeeHealthcare',
  'enableArcade',
  'tieredCareerGoal',
  'enableParkSystem',
  'enableCookingSystem',
  'nerfFrontlineSocial',
  'enableSoulCrushingJobs',
  'enableInitiativeRevamp',
] as const;

export const BASE_TIME_RULE_KEYS: readonly (keyof BaseTimeRules)[] = [
  'hoursPerTurn',
  'buildingEntryCost',
  'workSessionCost',
  'studySessionCost',
  'jobApplicationCost',
  'relaxCost',
  'relaxGain',
  'newspaperCost',
  'starvationPenalty',
  'doctorPenalty',
  'loanCost',
  'brokerCost',
] as const;

export const ADVANCED_TIME_RULE_KEYS: readonly (keyof AdvancedTimeRules)[] = [
  ...BASE_TIME_RULE_KEYS,
  'burnoutPenalty',
  'cleaningServiceCost',
  'socializeCost',
] as const;

export const BASE_ECONOMY_RULE_KEYS: readonly (keyof BaseEconomyRules)[] = [
  'rentGarnishRate',
  'rentFee',
  'repairCostMin',
  'repairCostMax',
  'pawnPayoutRate',
  'pawnRedeemRate',
  'bankTransactionIncrementSmall',
  'bankTransactionIncrementLarge',
  'loanPaymentAmount',
  'loanInterestAmount',
  'loanPrincipalAmount',
  'model',
  'baselineReading',
  'minReading',
  'maxReading',
  'priceFloorPercent',
  'priceCeilingPercent',
  'upwardBounceStrongThreshold',
  'upwardBounceModerateThreshold',
  'downwardBounceStrongThreshold',
  'downwardBounceModerateThreshold',
  'sectorRisks',
] as const;

export const ADVANCED_ECONOMY_RULE_KEYS: readonly (keyof AdvancedEconomyRules)[] = [
  ...BASE_ECONOMY_RULE_KEYS,
  'cleaningServiceBasePrice',
  'socializeLowCostCashCost',
  'socializeSecurityCashCost',
  'socializePenthouseCashCost',
  'moveFeeMessThreshold',
  'moveFeeMessRate',
  'moveFeeDurableRate',
] as const;

export const BASE_STAT_RULE_KEYS: readonly (keyof BaseStatRules)[] = [
  'startingHappiness',
  'minHappiness',
  'maxHappiness',
  'startingRelaxation',
  'minRelaxation',
  'maxRelaxation',
  'relaxationDecayRate',
  'relaxationDoctorChance',
  'startingExperience',
  'maxExperience',
  'startingDependability',
  'maxDependability',
  'dependabilityWeeklyDecay',
  'startingCasualClothesWeeks',
] as const;

export const ADVANCED_STAT_RULE_KEYS: readonly (keyof AdvancedStatRules)[] = [
  ...BASE_STAT_RULE_KEYS,
  'enableAdvancedStats',
  'mentalWarningThreshold',
  'physicalWarningThreshold',
  'startingPhysicalCondition',
  'startingMentalCondition',
  'minPhysicalCondition',
  'maxPhysicalCondition',
  'minMentalCondition',
  'maxMentalCondition',
  'globalMaxMentalCondition',
  'physicalDoctorThreshold',
  'physicalDoctorChancePerPoint',
  'doctorVisitPhysicalThreshold',
  'doctorVisitPhysicalChancePerPoint',
  'hotTubMaxMessBonus',
  'lowSpiritsThreshold',
  'lowSpiritsChancePerPoint',
  'workGrindThreshold',
  'workGrindMentalCost',
  'workGrindPhysicalCost',
  'workPhysicalCost',
  'workNormalMentalCost',
  'workOvertimeThreshold',
  'workOvertimePhysicalCost',
  'workOvertimeMentalCost',
  'studyMentalCost',
  'studyNormalMentalCost',
  'studyNormalPhysicalCost',
  'studyGrindThreshold',
  'studyGrindMentalCost',
  'studyGrindPhysicalCost',
  'studyOvertimeThreshold',
  'studyOvertimeMentalCost',
  'studyOvertimePhysicalCost',
  'resilienceDropThreshold',
  'cleanPhysicalCost',
  'initialPhysicalMax',
  'initialMinPhysical',
  'globalPhysicalMin',
  'minMaxPhysical',
  'globalMessMax',
  'lowCostMessMax',
  'securityMessMax',
  'initialMessMin',
  'globalMessMin',
  'startingSocial',
  'minSocial',
  'maxSocial',
  'relaxMessIncrease',
  'doctorPhysicalBounceBack',
  'starvationMaxPhysicalPenalty',
  'lowSpiritsMentalBounceBack',
  'globalMaxPhysicalCondition',
  'heavyPhysicalMinRequirement',
  'mentalMaxBaseValue',
  'mentalMaxDegreeBonus',
  'mentalMaxBookLimit',
  'mentalMaxBookBonus',
  'mentalMaxComputerBonus',
  'baseSkillCap',
  'maxSkillCap',
  'baseEmployability',
  'employabilityMarginRate',
  'employabilityMaxMarginBonus',
  'maxWageCompetitionPenalty',
  'employabilitySkillBonusRate',
  'generalSocialEmployabilityRate',
  'socialEmployabilityBaseline',
  'frontlineSocialEmployabilityRate',
  'tagCompetitionModifiers',
  'workMistakePhysicalThreshold',
  'workMistakeHeavyPhysicalThreshold',
  'workMistakePhysicalChancePerPoint',
  'workMistakeMentalThreshold',
  'workMistakeExecutiveMentalThreshold',
  'workMistakeMentalChancePerPoint',
  'workMistakeSocialThreshold',
  'workMistakeFrontlineSocialThreshold',
  'workMistakeSocialChancePerPoint',
  'workMistakeExecutiveExpMargin',
  'workMistakeExecutiveExpChancePerPoint',
  'workMistakeGrindThresholdBonus',
  'workMistakeOvertimeThresholdBonus',
  'workMistakeNewJobExpMargin',
  'workMistakeNewJobExpChancePerPoint',
  'careerTierCaps',
  'careerBaseShare',
  'careerPerformanceDepTarget',
  'careerRaiseBonus',
] as const;

export const EVENT_RULE_KEYS: readonly (keyof EventRules)[] = [
  'marketCrashDivisor',
  'marketCrashThreshold',
  'marketCrashStartWeek',
  'economicBoomDivisor',
  'economicBoomStartWeek',
  'economicBoomThreshold',
  'willyRobberyStartWeek',
  'applianceBreakStartWeek',
  'charity',
] as const;

export const MAP_RULE_KEYS: readonly (keyof MapRules)[] = [
  'allowDiagonalMovement',
  'movementCostModel',
  'movementCostPerNode',
  'stepsPerHour',
] as const;

/**
 * Human-readable descriptions for each rule (concise and without "If true," intros).
 */
export const RULE_DESCRIPTIONS: Record<string, string> = {
  versionClass: 'Pipeline classification (base for Classic/QoL frozen pipeline, advanced for Advanced/custom pipeline)',
  advancedStores: 'Consolidates grocery inventory into a single bulk item (1-12 weeks) and enables ticket multi-buy',
  dynamicSkillCaps: 'Skill caps scale dynamically with completed degrees instead of a flat 10 cap',
  wageScaledEmployability: 'Hiring chances scale dynamically with normalized wage competition, qualification margin, and domain skills',
  locationProbation: 'Workplace locations place players on probation for the turn upon termination, halving hiring chances',
  showWindowPositionSize: 'Shows coordinate, dimension, and margin tools on building location windows',
  allowWindowMoveResize: 'Allows dragging window headers to move and corner handles to resize location windows',
  enableCaffeineSystem: 'Enables coffee drinking (+5 Mistake Buffer per cup up to +10) and unlocks Weekend Sprint cards after high coffee intake',
  enableBusyWeeks: 'Enables periodic "All Hands on Deck!" busy weeks at fast-food locations with surge pay, accelerated XP/Dep, and absentee penalties',
  hospitalEmployeeHealthcare: 'Grants hospital employees healthcare coverage (free/discounted doctor visits and enhanced physical bounce-back)',
  enableArcade: 'Enables playing arcade games at arcade-equipped restaurants for quick mental relief and happiness',
  enableParkSystem: 'Enables dynamic park interactions (stroll, jog, bench rest), cabin fever from indoor over-relaxation, and outdoor random events',
  enableCookingSystem: 'Enables weekly meal preparation, stove cooking, microwave prep/thaw bonuses, standalone freezer storage, and eliminates the infinite can exploit',
  nerfFrontlineSocial: 'Removes early-shift guaranteed Social on frontline_service jobs; shifts 3+ roll a Social-tapered chance for +1 Social',
  enableSoulCrushingJobs: 'Inflicts -1 Mental stagnation penalty when working standard or coast shifts at a non-fulfilling job at Experience cap',
  enableInitiativeRevamp: 'Enforces work_work cost parity, full-cost/mistake penalties for rushed (<6h) Show Leadership shifts, and tier-scaled initiative risk',
  tieredCareerGoal: 'Career goal progress is capped by your current job tier (25/45/65/85/100) plus dependability and raises',
  economicUpsideBonus: 'Fixes authentic Sierra bytecode typo to enable intended upside risk bonuses when market rolls hit upper range',
  reenterCurrentLocationCost: 'Entering or re-opening the current building location costs standard building entry time (2 hours)',
  pixelatedSprites: 'Renders character sprites with crisp pixelation (nearest-neighbor) instead of smooth filtering',
  removeCharacterBg: 'Renders character sprites with transparent backgrounds instead of solid colored backdrops',
  authenticCurvedPaths: 'Renders the board using authentic curved sidewalks and non-straight waypoint paths from the original game',
  streetRobberyOnTurnEnd: 'Allows street robbery when leaving the Bank or Black Market upon ending a turn (0 hours left)',
  predictiveNewspaperStockTips: 'Enables predictive stock market tips and financial column in the weekly newspaper',
  advancedHomeGUI: 'Uses the card-based GUI and visual apartment showcase for Home',
  advancedWorkGUI: 'Uses the card-based GUI and work shift console for workplaces',
  workConsoleStyle: 'Work console style for workplaces: movable popup window or flanking side wings',
  advancedMaintenance: 'Appliances break instead of auto-repairing for money, requiring manual repair, service, or disposal',
  showJobTags: 'Displays job archetype tags (Always Hiring, Frontline Service, Technical, etc.) in the Employment Office',
  pawnRummageBins: 'Enables Dusty Junk Bins & Crates section in the Pawn Shop for rummaging bargains, curios, and spare parts',
  strictEviction: 'Warns at 1 month rent debt and evicts from apartment at >2 months debt',
  preventPawnArbitrage: 'Prevents infinite-money exploits by adjusting pawn redemption and clearance prices with the economic index',
  fluctuatingRent: 'Rent rates adjust dynamically with economic index changes',
  clothingDecaysAll: 'All clothing in inventory decays by 1 week every turn (vs only worn clothing)',
  autoEquipBestClothes: 'Automatically equips best available clothes for current job',
  clothesSwitching: 'Policy for wardrobe changes (autoBest, anywhere, homeOrStore, homeOnly)',
  classicStockMarket: 'Uses original stock market price calculations',
  allowPartialHours: 'Allows studying/working for remaining hours even if less than full session',
  enableRelaxationDoctor: 'Triggers mandatory doctor visit if relaxation drops below threshold',
  requireJobForLoan: 'Requires holding a job to qualify for bank loan',
  rollingLoanDeadline: 'Calculates loan payment deadline as 4 weeks from loan date rather than end of calendar month',
  helpfulUI: 'Displays exact prices, transaction fees, and loan costs in UI',
  enableAnimations: 'Enables money transaction popups and UI animations',
  allowOverAchievingGoals: 'Allows progression metrics to exceed 100%',
  bypassDoctorIfBroke: 'Bypasses mandatory doctor visit without penalty if player has no money',
  relaxationDoctorThreshold: 'Relaxation level threshold that triggers mandatory doctor event',
  grantExpOnJobSwitch: 'Grants +2 Experience immediately whenever hired for a new job',
  alternativeWeekends: 'Presents interactive card-based choices during weekends with deck momentum and risk/reward options',
  protectBuiltInAppliances: 'Protects built-in appliances from theft during apartment burglaries',
  allowEmployedRentPayment: 'Allows paying rent manually at any time if employed at Rent Office',
  delayBookSetCredit: 'Requires waiting until next turn for 3-book set lesson discount',
  allowEatingSpoiledFood: 'Allows eating spoiled or expired food',
  reducedDegreeStatBonus: 'Reduces the Dependability and Experience boost from degrees from +5 to +2',
  depthScaledDegreeBonus: 'Scales graduation Dependability and Max Experience bonuses by prerequisite depth: +(depth + 1) instead of flat +5',
  showItemImages: 'Displays graphical icons for items in menus and inventory',
  hudLayout: 'HUD layout style (Auto-detect based on screen orientation, Top HUD, or Side HUD)',
  guiStyle: 'GUI visual presentation theme (Generated modern vector or Authentic 1990 Sierra VGA)',

  delayRobberyFoodSpoilage: 'Grants a 1-week grace period before food rots when a refrigerator is stolen',
  maskEarlyJobRejections: 'Masks low dependability rejection as "No openings" (and suppresses "Poor Work History" if other requirements are missing) during turns 1-4 (Original Floppy/CD-ROM behavior)',
  percentageEducation: 'Tracks degree progress on a 0-100% continuous progress scale',
  proportionalDivisibleActions: 'Scales gains and stamina costs proportionally for continuous actions (Work, Study, Relax, Clean)',
  conditionResolution: 'Step resolution for physical and mental condition scores (default 0.5 for half points)',
  educationResolution: 'Decimal precision for percentage degree progress (default 0.1)',
  spaceCapping: 'Limits inventory durables and mess according to housing tier space capacity',

  marketCrashDivisor: 'Divisor applied to stock market values during market crash event',
  marketCrashThreshold: 'Minimum economic reading required for a market crash to trigger (default 80)',
  marketCrashStartWeek: 'Game turn/week when stock market crash events begin (e.g. week 4 or 8)',
  economicBoomDivisor: 'Divisor determining the frequency of economic boom events (default 30 or 50)',
  economicBoomStartWeek: 'Game turn/week when economic boom events begin (e.g. week 4 or 8)',
  economicBoomThreshold: 'Maximum reading threshold for economic boom events to trigger (default 120)',
  minEconomicReading: 'The lowest possible value the economic index (reading) can reach (-90 for Floppy, -30 for CD-ROM)',
  willyRobberyStartWeek: 'Game turn/week when Willy robbery events begin',
  applianceBreakStartWeek: 'Game turn/week when random appliance breakdown events begin',
  charity: 'Charity eligibility limits and payout rules',
  'charity.maxCash': 'Maximum cash limit to remain eligible for charity payout',
  'charity.maxWealth': 'Maximum wealth limit to remain eligible for charity payout',
  'charity.wealthMetric': 'Wealth calculation metric for charity (durableValue vs netWorth)',
  
  useHomeTimeRobbery: 'Uses a moving average of time spent at home for robbery chances instead of relaxation',
  usePhysicalMentalConditions: 'Splits relaxation into detailed Physical and Mental conditions',
  useSkills: 'Enables Management and Technical skill tracking and job performance bonuses',
  turnStartAtHome: 'Forces the player to start their turn inside their apartment',
  trackMess: 'Enables tracking and cleaning of apartment mess',
  trackSocial: 'Tracks Social standing stat (gained from gatherings, fast food, frontline service, etc.)',

  maxEnrolledClasses: 'Maximum number of courses a player can be concurrently enrolled in (set to 999 or high number for unlimited)',

  // MapRules
  allowDiagonalMovement: 'Allows diagonal node movement across the board',
  movementCostModel: 'Movement time calculation model (hops or waypoints)',
  movementCostPerNode: 'Hours deducted per node hop in hop-based movement model',
  stepsPerHour: 'Number of waypoint steps traversed per hour of travel',

  // TimeRules
  hoursPerTurn: 'Total number of hours available to the player per week (turn)',
  buildingEntryCost: 'Hours required to travel to and enter a location',
  workSessionCost: 'Hours required to complete a single work shift',
  studySessionCost: 'Hours required to complete a single study session',
  jobApplicationCost: 'Hours required to submit a job application',
  relaxCost: 'Hours required to perform a relaxation action',
  relaxGain: 'Amount of relaxation (or physical condition) gained per relax action',
  newspaperCost: 'Hours required to read the newspaper (look for jobs)',
  starvationPenalty: 'Time penalty (in hours) deducted next turn if the player fails to eat',
  doctorPenalty: 'Time penalty (in hours) deducted if a mandatory doctor visit is triggered',
  burnoutPenalty: 'Time penalty (in hours) deducted if mental health leave is taken for burnout',
  loanCost: 'Hours required to negotiate or process a bank loan',
  brokerCost: 'Hours required to visit the stock broker',
  cleaningServiceCost: 'Hours required when using the professional cleaning service',
  socializeCost: 'Hours required when socializing with friends or neighbors',

  // EconomyRules
  rentGarnishRate: 'Percentage of wages garnished if evicted with outstanding rent debt',
  rentFee: 'Percentage penalty applied when rent is overdue',
  repairCostMin: 'Minimum percentage cost (of purchase price) to repair a broken appliance',
  repairCostMax: 'Maximum percentage cost (of purchase price) to repair a broken appliance',
  pawnPayoutRate: 'Percentage of an item\'s value received when pawning it',
  pawnRedeemRate: 'Percentage of an item\'s value required to redeem it from the pawn shop',
  bankTransactionIncrementSmall: 'Small transaction increment for banking UI',
  bankTransactionIncrementLarge: 'Large transaction increment for banking UI',
  loanPaymentAmount: 'Fixed payment amount for bank loans',
  loanInterestAmount: 'Interest charged per turn on active loans',
  loanPrincipalAmount: 'Principal deducted per turn on active loans',
  cleaningServiceBasePrice: 'Base price for professional apartment cleaning service',
  socializeLowCostCashCost: 'Cash cost to socialize while living in Low Cost Housing',
  socializeSecurityCashCost: 'Cash cost to socialize while living in Security Apartments',
  socializePenthouseCashCost: 'Cash cost to socialize while living in Penthouse Suites',
  moveFeeMessThreshold: 'Mess level threshold above which additional move-out cleaning fees apply',
  moveFeeMessRate: 'Fee charged per point of mess exceeding the moving mess threshold',
  moveFeeDurableRate: 'Fee charged per appliance or durable item when moving residences',
  model: 'Economic model mode (authentic_sectors or legacy_scalar)',
  baselineReading: 'Baseline starting reading for economic sectors (default 100)',
  minReading: 'Minimum sector reading floor (default 10 for Floppy, 70 for CD-ROM)',
  maxReading: 'Maximum sector reading ceiling (default 130)',
  priceFloorPercent: 'Absolute lowest price percentage scaling allowed (default 50%)',
  priceCeilingPercent: 'Absolute highest price percentage scaling allowed (default 250%)',
  upwardBounceStrongThreshold: 'Sector reading threshold triggering +2 upward bounce (e.g. 40 for Floppy, 80 for CD-ROM)',
  upwardBounceModerateThreshold: 'Sector reading threshold triggering +1 upward bounce (e.g. 70 for Floppy, 90 for CD-ROM)',
  downwardBounceStrongThreshold: 'Sector reading threshold triggering -2 downward bounce (default 120)',
  downwardBounceModerateThreshold: 'Sector reading threshold triggering -1 downward bounce (default 110)',
  sectorRisks: 'Volatility and momentum risk multipliers per economic sector',

  // StatRules
  startingHappiness: 'Initial happiness score at the start of a campaign',
  minHappiness: 'Minimum possible happiness score',
  maxHappiness: 'Maximum base happiness score',
  startingRelaxation: 'Initial relaxation score at the start of a campaign',
  minRelaxation: 'Minimum possible relaxation score',
  maxRelaxation: 'Maximum possible relaxation score',
  relaxationDecayRate: 'Amount of relaxation lost naturally per turn',
  relaxationDoctorChance: 'Probability of a doctor visit if relaxation is critically low',
  enableAdvancedStats: 'Enables advanced physical condition and mental health tracking',
  mentalWarningThreshold: 'Mental condition threshold below which low mental health warnings trigger',
  physicalWarningThreshold: 'Physical condition threshold below which low physical condition warnings trigger',
  startingPhysicalCondition: 'Initial physical condition (if Advanced Stats enabled)',
  startingMentalCondition: 'Initial mental condition (if Advanced Stats enabled)',
  minPhysicalCondition: 'Absolute minimum physical condition',
  maxPhysicalCondition: 'Absolute maximum physical condition',
  minMentalCondition: 'Absolute minimum mental condition',
  maxMentalCondition: 'Default maximum mental condition (can be expanded by degrees)',
  globalMaxMentalCondition: 'Absolute maximum mental condition (hard cap)',
  physicalDoctorThreshold: 'Physical condition level that triggers potential doctor visits',
  physicalDoctorChancePerPoint: 'Probability of doctor visit per point below the physical threshold',
  doctorVisitPhysicalThreshold: 'Physical condition threshold below which emergency doctor visits may trigger',
  doctorVisitPhysicalChancePerPoint: 'Probability increase per point below threshold for emergency doctor visit',
  hotTubMaxMessBonus: 'Bonus apartment mess tolerance granted by owning a hot tub',
  lowSpiritsThreshold: 'Mental condition level that triggers Low Spirits penalty',
  lowSpiritsChancePerPoint: 'Probability of Low Spirits per point below the mental threshold',
  workGrindThreshold: 'Number of work shifts taken in a turn before Grind penalties apply (e.g. 4 means actions 4-7)',
  workGrindMentalCost: 'Mental condition lost per work shift during Grind',
  workGrindPhysicalCost: 'Physical condition lost per work shift during Grind',
  workPhysicalCost: 'Physical condition lost per standard work shift (actions 1-3)',
  workNormalMentalCost: 'Mental condition lost per standard work shift (actions 1-3)',
  workOvertimeThreshold: 'Number of work shifts taken in a turn before Overtime penalties apply (e.g. 8 means action 8+)',
  workOvertimePhysicalCost: 'Physical condition lost per work shift during Overtime (action 8+)',
  workOvertimeMentalCost: 'Mental condition lost per work shift during Overtime (action 8+)',
  studyMentalCost: 'Mental condition lost per standard study session (actions 1-3)',
  studyNormalMentalCost: 'Mental condition lost per standard study session (actions 1-3)',
  studyNormalPhysicalCost: 'Physical condition lost per standard study session (actions 1-3)',
  studyGrindThreshold: 'Number of study sessions taken in a turn before Academic Grind penalties apply (e.g. 4 means actions 4-7)',
  studyGrindMentalCost: 'Mental condition lost per study session during Academic Grind (actions 4-7)',
  studyGrindPhysicalCost: 'Physical condition lost per study session during Academic Grind (actions 4-7)',
  studyOvertimeThreshold: 'Number of study sessions taken in a turn before Hyper-Accelerating penalties apply (e.g. 8 means action 8+)',
  studyOvertimeMentalCost: 'Mental condition lost per study session during Hyper-Accelerating (action 8+)',
  studyOvertimePhysicalCost: 'Mental condition lost per study session during Hyper-Accelerating (action 8+)',
  resilienceDropThreshold: 'Single-event mental drop threshold required to award a permanent resilience bonus (e.g. 3)',
  cleanPhysicalCost: 'Physical condition lost per cleaning action',
  initialPhysicalMax: 'Initial maximum physical condition ceiling',
  initialMinPhysical: 'Initial minimum physical condition floor',
  globalPhysicalMin: 'Absolute global minimum physical condition limit',
  minMaxPhysical: 'Absolute minimum ceiling for maximum physical condition',
  globalMessMax: 'Absolute maximum mess limit an apartment can reach',
  lowCostMessMax: 'Maximum mess capacity for Low Cost Housing',
  securityMessMax: 'Maximum mess capacity for Security Apartments',
  initialMessMin: 'Initial baseline mess floor',
  globalMessMin: 'Absolute minimum apartment mess level',
  startingSocial: 'Initial social connection score at campaign start',
  minSocial: 'Minimum possible social stat value',
  maxSocial: 'Maximum possible social stat value',
  relaxMessIncrease: 'Amount of apartment mess generated per relaxation action',
  doctorPhysicalBounceBack: 'Physical condition restored after receiving medical care',
  starvationMaxPhysicalPenalty: 'Maximum physical condition penalty suffered from starvation',
  lowSpiritsMentalBounceBack: 'Mental condition restored when recovering from Low Spirits',
  globalMaxPhysicalCondition: 'Absolute maximum possible physical condition cap',
  heavyPhysicalMinRequirement: 'Minimum physical condition required to work heavy physical jobs without penalty',
  mentalMaxBaseValue: 'Base maximum mental condition ceiling',
  mentalMaxDegreeBonus: 'Bonus maximum mental condition ceiling granted per completed degree',
  mentalMaxBookLimit: 'Maximum number of non-encyclopedia books that grant bonus maximum mental condition',
  mentalMaxBookBonus: 'Bonus maximum mental condition ceiling granted per book up to the limit',
  mentalMaxComputerBonus: 'Bonus maximum mental condition ceiling granted by owning a personal computer',
  startingCasualClothesWeeks: 'Initial durability in weeks of starting casual clothes',
  startingExperience: 'Initial work experience points at campaign start',
  startingDependability: 'Initial dependability points at campaign start',
  maxExperience: 'Maximum work experience points attainable',
  maxDependability: 'Maximum dependability points attainable',
  dependabilityWeeklyDecay: 'Dependability points lost each week if unemployed',

  // Skill & Employability overhaul stat rules
  baseSkillCap: 'Base maximum skill cap for technical and management skills without degrees',
  maxSkillCap: 'Absolute ceiling for technical and management skills across all degree bonuses',
  baseEmployability: 'Baseline employability chance (percentage) for meeting minimum job requirements',
  employabilityMarginRate: 'Employability percentage bonus per point of dependability and experience exceeding requirements',
  employabilityMaxMarginBonus: 'Maximum employability bonus attainable from exceeding job qualification margins',
  maxWageCompetitionPenalty: 'Maximum employability penalty applied to highest-paying jobs due to labor market wage competition',
  employabilitySkillBonusRate: 'Employability percentage bonus per point of relevant technical or management skill',
  generalSocialEmployabilityRate: 'Employability percentage bonus rate per point of social standing for standard jobs',
  socialEmployabilityBaseline: 'Neutral baseline social standing for frontline service jobs',
  frontlineSocialEmployabilityRate: 'Employability multiplier applied to social deviation from baseline for frontline service jobs',
  tagCompetitionModifiers: 'Applicant competition modifiers applied based on job characteristics (e.g. heavy physical labor, downtime)',
  workMistakeGrindThresholdBonus: 'Extra Physical and Mental safety threshold added during Grind shifts (4-7)',
  workMistakeOvertimeThresholdBonus: 'Extra Physical and Mental safety threshold added during Overtime shifts (8+)',
  workMistakeNewJobExpMargin: 'Experience margin above requirement for non-executive jobs during Grind/Overtime to avoid inexperience mistakes',
  workMistakeNewJobExpChancePerPoint: 'Inexperience mistake probability per Experience point below margin during non-executive Grind/Overtime shifts'
};
