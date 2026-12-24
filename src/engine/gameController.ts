/**
 * gameController.ts — View-agnostic game controller layer.
 *
 * The GUI (useGameEngine.ts), the CLI (cli/index.ts) and replays all play the
 * game through processControllerAction, so the same actions always give the
 * same result. Views decide how to show a result (animations, modals); they
 * never work out game outcomes themselves.
 *
 * All functions are pure or return new state (immutable pattern
 * matching the engine).
 */

import type { GameState, PlayerState, GameEvent } from './gameState'
import type { CampaignBundle } from './dataLoader'
import { gameReducer, type GameAction, type ReducerContext } from './gameReducer'
import { getHomeNodeId, processTurnStart } from './turnProcessor'
import { getAvailableActions, type ActionChoice } from './actionProvider'
import type { EngineDecision } from './replayTypes'
import { Random } from '../utils/rng'
import { calcWealthProgress, calcEducationProgress, calcCareerProgress } from './statMath'
import { calcLiquidAssets } from './economyEngine'
import { spendHours } from './timeManager'
import { canEnterBuilding } from './buildingRules'
import { calcRequiredLessons } from './educationEngine'
import { getBuildingAt, isInsideBuilding, leaveBuilding, type StreetRobbery } from './buildingExit'
import { type DebugAction, isDebugAction, applyDebugAction } from './debugActions'

// ─── Controller Types ───────────────────────────────────────────

/** Extended action type that includes controller-level actions */
export type ControllerAction =
  | GameAction
  | DebugAction
  | { type: 'enter_building' }
  /** Step out onto the street, where Wild Willy may be waiting. */
  | { type: 'exit_building' }
  /** Give up the hours left today, without going home yet. */
  | { type: 'finish_day' }
  /** Go home and pass play to the next player, or start the next week after the last one. */
  | { type: 'end_turn' }
  /** The player has read this week's events. */
  | { type: 'acknowledge_events' }
  /** The player has seen their weekend and starts the week. */
  | { type: 'start_week' }

/** Result of processing an action through the controller */
export interface ActionResult {
  state: GameState
  insideBuilding: boolean
  actionLog?: GameEvent | GameEvent[]
  /** True when a new week started (every player has ended their turn). */
  turnAdvanced: boolean
  /** Whose turn it is after this action. */
  nextPlayerIndex: number
  /** Set when the player was mugged on the way out of a building. */
  robbery?: StreetRobbery
  outEngineDecisions?: EngineDecision[]
}

/** Structured game state summary for display (by any view) */
export interface GameSummary {
  turn: number
  phase: string
  economicIndex: number
  player: {
    name: string
    money: number
    bankSavings: number
    happiness: number
    experience: number
    dependability: number
    relaxation: number
    hoursRemaining: number
    position: string
    locationName: string
    insideBuilding: boolean
    currentJobId: string | null
    currentJobTitle: string | null
    currentJobWage: number
    currentJobLocation: string | null
    currentHousingId: string
    loanDebt: number
    rentPaidUntilWeek: number
    rentDue: boolean
    degrees: string[]
    enrolledClasses: Record<string, { completed: number; required: number; degreeName: string }>
    inventory: {
      freshFoodUnits: number
      fastFoodCount: number
      casualClothesWeeks: number
      dressClothesWeeks: number
      businessClothesWeeks: number
      selectedClothes: string
      appliances: string[]
      books: string[]
      lotteryTickets: number
      stocks: { tBills: number; holdings: Record<string, number> }
      pawnedItems: { itemId: string; redeemCost: number }[]
    }
    goalAllotment: { wealth: number; happiness: number; education: number; career: number }
    goalProgress: { wealth: number; happiness: number; education: number; career: number }
    warnings: string[]
  }
  turnEvents: GameEvent[]
  weekendResult?: { event: GameEvent; cost: number }
  newspaperHeadline: GameEvent | null
  availableActions: { id: string; label: string; action: ControllerAction }[]
  gameOver: boolean
  hasWon: boolean
}

// ─── Controller Functions ───────────────────────────────────────

/**
 * Process a controller-level action and return the full updated state.
 *
 * This is the only way any view changes a game in progress. The input state is
 * never modified.
 */
export function processControllerAction(
  state: GameState,
  campaign: CampaignBundle,
  playerIndex: number,
  insideBuilding: boolean,
  action: ControllerAction,
  inEngineDecisions?: EngineDecision[]
): ActionResult {
  const player = state.players[playerIndex]
  const unchanged: ActionResult = { state, insideBuilding, turnAdvanced: false, nextPlayerIndex: playerIndex }

  switch (action.type) {
    case 'enter_building': {
      const currentBuilding = getBuildingAt(campaign, player.position)
      if (currentBuilding) {
        const check = canEnterBuilding(currentBuilding, player, state.turn, campaign, state.rules)
        if (!check.canEnter) {
          return {
            ...unchanged,
            insideBuilding: false,
            actionLog: check.reason === 'rent_office_closed'
              ? { key: 'rentOffice.closed', params: { week: check.nextOpenWeek ?? 4 } }
              : { key: 'buildingModal.dontLiveHere' }
          }
        }
      }
      const entryCost = campaign.config.timeRules.buildingEntryCost ?? 2
      let updatedPlayer = spendHours(player, entryCost)
      if (updatedPlayer.turnFlags && currentBuilding) {
        updatedPlayer = {
          ...updatedPlayer,
          turnFlags: {
            ...updatedPlayer.turnFlags,
            enteredBuildingThisTurn: currentBuilding,
          }
        }
      }
      return { ...unchanged, state: updatePlayerInState(state, playerIndex, updatedPlayer), insideBuilding: true }
    }

    case 'exit_building': {
      if (!insideBuilding && !isInsideBuilding(player, campaign)) return unchanged
      return { ...unchanged, ...stepOutside(state, campaign, playerIndex, inEngineDecisions), insideBuilding: false }
    }

    case 'finish_day':
      if (player.hoursRemaining === 0) return unchanged
      return { ...unchanged, state: updatePlayerInState(state, playerIndex, { ...player, hoursRemaining: 0 }) }

    case 'end_turn': {
      let current = updatePlayerInState(state, playerIndex, { ...player, hoursRemaining: 0 })
      let outEngineDecisions: EngineDecision[] = []
      let robbery: StreetRobbery | undefined
      if (insideBuilding || isInsideBuilding(player, campaign)) {
        const exit = stepOutside(current, campaign, playerIndex, inEngineDecisions)
        current = exit.state
        robbery = exit.robbery
        outEngineDecisions = exit.outEngineDecisions
      }

      const endingPlayer = current.players[playerIndex]
      current = updatePlayerInState(current, playerIndex, {
        ...endingPlayer,
        position: getHomeNodeId(endingPlayer, campaign)
      })

      const isLastPlayer = playerIndex === state.players.length - 1
      if (isLastPlayer) {
        current = processTurnStart(current, campaign, {
          inDecisions: inEngineDecisions,
          outDecisions: outEngineDecisions
        })
      }
      return {
        state: current,
        insideBuilding: false,
        turnAdvanced: isLastPlayer,
        nextPlayerIndex: isLastPlayer ? 0 : playerIndex + 1,
        robbery,
        outEngineDecisions
      }
    }

    case 'acknowledge_events':
    case 'start_week': {
      const seen = action.type === 'start_week' ? { hasSeenWeekend: true } : { hasSeenEvents: true }
      return {
        ...unchanged,
        state: updatePlayerInState(state, playerIndex, { ...player, turnFlags: { ...player.turnFlags, ...seen } })
      }
    }

    default: {
      if (isDebugAction(action)) {
        return { ...unchanged, state: applyDebugAction(state, action, campaign) }
      }
      const rng = new Random(state.rngState)
      const context: ReducerContext = {
        campaign,
        rules: state.rules,
        turn: state.turn,
        economicIndex: state.economicIndex,
        rng,
        state,
        engineDecisions: inEngineDecisions
      }
      const result = gameReducer(player, action, context)
      const newState: GameState = {
        ...updatePlayerInState(state, playerIndex, result.updatedPlayer),
        rngState: rng.getState(),
        ...(result.updatedPawnShopItemsForSale ? { pawnShopItemsForSale: result.updatedPawnShopItemsForSale } : {}),
        ...(result.updatedDebugQueue !== undefined ? { debugQueue: result.updatedDebugQueue } : {})
      }
      const moved = result.updatedPlayer.position !== player.position
      return {
        ...unchanged,
        state: newState,
        insideBuilding: moved ? isInsideBuilding(result.updatedPlayer, campaign) : insideBuilding,
        actionLog: result.actionLog,
        outEngineDecisions: result.outEngineDecisions
      }
    }
  }
}

function stepOutside(
  state: GameState,
  campaign: CampaignBundle,
  playerIndex: number,
  inDecisions: EngineDecision[] | undefined
): { state: GameState; robbery?: StreetRobbery; outEngineDecisions: EngineDecision[] } {
  const rng = new Random(state.rngState)
  const outDecisions: EngineDecision[] = []
  const { player, debugQueue, robbery } = leaveBuilding(
    state.players[playerIndex],
    { state, campaign, turn: state.turn, rng, rules: state.rules },
    { inDecisions, outDecisions }
  )
  if (player === state.players[playerIndex]) return { state, outEngineDecisions: outDecisions }
  return {
    state: { ...updatePlayerInState(state, playerIndex, player), rngState: rng.getState(), debugQueue },
    robbery,
    outEngineDecisions: outDecisions
  }
}

/**
 * Build a complete structured summary of the current game state
 * suitable for display by any view (CLI, GUI, JSON API).
 */
export function getGameSummary(
  state: GameState,
  campaign: CampaignBundle,
  playerIndex: number,
  insideBuilding: boolean
): GameSummary {
  const player = state.players[playerIndex]
  const currentNode = campaign.map.nodes.find(n => n.id === player.position)

  // Resolve location name
  let locationName = currentNode?.id || 'Unknown'
  if (currentNode?.buildingId) {
    const bDef = campaign.buildings.find(b => b.id === currentNode.buildingId)
    if (bDef) locationName = `${bDef.name} (${insideBuilding ? 'Inside' : 'Outside'})`
  }

  // Resolve job info
  const jobDef = player.currentJobId
    ? campaign.jobs.find(j => j.id === player.currentJobId)
    : null
  const jobBuilding = jobDef
    ? campaign.buildings.find(b => b.id === jobDef.locationId)
    : null

  // Calculate goal progress
  const liquidAssets = calcLiquidAssets(player, campaign, state.economicIndex, state.turn, state.economySimulation, state.rules)
  const wealthProgress = calcWealthProgress(liquidAssets)
  const educationProgress = calcEducationProgress(player.degrees.length, state.rules)
  const careerProgress = calcCareerProgress(player.dependability, player.currentJobId !== null, {
    job: jobDef,
    allJobs: campaign.jobs,
    raisesAtCurrentJob: player.raisesAtCurrentJob,
    rules: state.rules,
    statRules: campaign.config.statRules,
  })

  // Build enrolled classes with progress info
  const enrolledClasses: Record<string, { completed: number; required: number; degreeName: string }> = {}
  for (const [degId, lessonsCompleted] of Object.entries(player.enrolledClasses)) {
    const degDef = campaign.education.find(d => d.id === degId)
    if (degDef) {
      enrolledClasses[degId] = {
        completed: lessonsCompleted,
        required: calcRequiredLessons(player, degDef, state.rules),
        degreeName: degDef.name,
      }
    }
  }

  // Build warnings
  const warnings: string[] = []
  const fastFoodCount = player.inventory.fastFoodItems?.length || 0
  if (player.inventory.freshFoodUnits === 0 && fastFoodCount === 0) {
    warnings.push('NO FOOD — you will starve next week!')
  }
  const clothesScore = player.inventory.casualClothesWeeks + player.inventory.dressClothesWeeks + player.inventory.businessClothesWeeks
  if (clothesScore <= 1 && clothesScore > 0) {
    warnings.push('CLOTHES WEARING OUT — buy new clothes soon!')
  }
  if (clothesScore === 0) {
    warnings.push('NO CLOTHES — happiness and job prospects suffer!')
  }
  if (!player.turnFlags.rentPaidThisTurn && state.turn >= player.rentPaidUntilWeek) {
    warnings.push('RENT DUE!')
  }
  if (player.loanDebt > 0 && player.turnFlags.loanPayableWarning) {
    warnings.push('LOAN PAYMENT DUE!')
  }
  const isEmployedAtRedPirate = player.currentJobId ? campaign.jobs.some(j => j.id === player.currentJobId && j.locationId === 'red_pirate') : false;
  const isRedPirateBusy = Boolean(state.rules?.enableBusyWeeks && state.busyLocations?.['red_pirate']);
  const hasWorkedThisTurn = Boolean(player.turnFlags.hasWorked) || (player.workActionsThisTurn || 0) > 0;
  if (isEmployedAtRedPirate && isRedPirateBusy && !hasWorkedThisTurn) {
    warnings.push('🏴‍☠️ ALL HANDS ON DECK — Shift required at Red Pirate this week!');
  }

  // Build available actions with semantic IDs
  const availableActions = getControllerActions(player, state, campaign, insideBuilding)

  return {
    turn: state.turn,
    phase: state.phase,
    economicIndex: state.economicIndex,
    player: {
      name: player.name,
      money: player.money,
      bankSavings: player.bankSavings,
      happiness: player.happiness,
      experience: player.experience,
      dependability: player.dependability,
      relaxation: player.relaxation,
      hoursRemaining: player.hoursRemaining,
      position: player.position,
      locationName,
      insideBuilding,
      currentJobId: player.currentJobId,
      currentJobTitle: jobDef?.title || null,
      currentJobWage: player.currentWage,
      currentJobLocation: jobBuilding?.name || null,
      currentHousingId: player.currentHousingId,
      loanDebt: player.loanDebt,
      rentPaidUntilWeek: player.rentPaidUntilWeek,
      rentDue: !player.turnFlags.rentPaidThisTurn && state.turn >= player.rentPaidUntilWeek,
      degrees: player.degrees,
      enrolledClasses,
      inventory: {
        freshFoodUnits: player.inventory.freshFoodUnits,
        fastFoodCount,
        casualClothesWeeks: player.inventory.casualClothesWeeks,
        dressClothesWeeks: player.inventory.dressClothesWeeks,
        businessClothesWeeks: player.inventory.businessClothesWeeks,
        selectedClothes: player.inventory.selectedClothes || 'none',
        appliances: player.inventory.appliances.map(a => a.id),
        books: player.inventory.books,
        lotteryTickets: player.inventory.lotteryTickets,
        stocks: {
          tBills: player.inventory.stocks.tBills,
          holdings: { ...player.inventory.stocks.holdings },
        },
        pawnedItems: (player.inventory.pawnedItems || []).map(p => ({
          itemId: p.itemId,
          redeemCost: p.redeemCost,
        })),
      },
      goalAllotment: {
        wealth: player.goalAllotment.wealth,
        happiness: player.goalAllotment.happiness,
        education: player.goalAllotment.education,
        career: player.goalAllotment.career,
      },
      goalProgress: {
        wealth: wealthProgress,
        happiness: player.happiness,
        education: educationProgress,
        career: careerProgress,
      },
      warnings,
    },
    turnEvents: player.turnEvents,
    weekendResult: player.weekendResult
      ? { event: player.weekendResult.event, cost: player.weekendResult.cost }
      : undefined,
    newspaperHeadline: player.newspaperHeadline,
    availableActions,
    gameOver: state.phase === 'game-over',
    hasWon: player.hasWon === true,
  }
}

/**
 * Wraps getAvailableActions but adds semantic string IDs to each action.
 * IDs are human-readable: enter, exit, move:bank, work:cook, buy:casual_clothes, etc.
 */
export function getControllerActions(
  player: PlayerState,
  state: GameState,
  campaign: CampaignBundle,
  insideBuilding: boolean
): { id: string; label: string; action: ControllerAction }[] {
  const rawActions = getAvailableActions(player, state, campaign, insideBuilding)
  const result: { id: string; label: string; action: ControllerAction }[] = []

  for (const choice of rawActions) {
    const id = buildActionId(choice, campaign)
    result.push({ id, label: choice.label, action: choice.action as ControllerAction })
  }

  // Always offer end_turn: early end when hours remain, mandatory when hours exhausted
  result.push({
    id: 'end_turn',
    label: player.hoursRemaining > 0 ? 'End Turn Early' : 'End Turn',
    action: { type: 'end_turn' },
  })

  return result
}

// ─── Internal Helpers ───────────────────────────────────────────

/**
 * Replace a single player in the state, returning a new state object.
 */
function updatePlayerInState(state: GameState, playerIndex: number, player: PlayerState): GameState {
  if (state.players[playerIndex] === player) return state
  const newPlayers = [...state.players]
  newPlayers[playerIndex] = player
  return { ...state, players: newPlayers }
}

/**
 * Build a human-readable semantic ID for an action choice.
 */
function buildActionId(choice: ActionChoice, campaign: CampaignBundle): string {
  const action = choice.action

  switch (action.type) {
    case 'enter_building':
      return 'enter'
    case 'exit_building':
      return 'exit'
    case 'move':
      return buildMoveId(action.nodeId, campaign)
    case 'work':
      return buildWorkId(action.jobId, campaign)
    case 'apply':
      return buildApplyId(action.jobId, campaign)
    case 'buy':
      return action.eatMode ? `buy:${action.itemId}:${action.eatMode}` : `buy:${action.itemId}`
    case 'enroll':
      return `enroll:${action.degreeId}`
    case 'study':
      return `study:${action.degreeId}`
    case 'relax':
      return 'relax'
    case 'prep_meal':
      return `prep_meal:${action.mealType}`
    case 'bank_transaction':
      return action.amount > 0 ? `deposit_${action.amount}` : `withdraw_${Math.abs(action.amount)}`
    case 'take_loan':
      return 'take_loan'
    case 'pay_loan':
      return action.amount !== undefined ? `pay_loan_${action.amount}` : 'pay_loan'
    case 'rent_transaction':
      return 'pay_rent'
    case 'move_apartment':
      return `move_apartment:${action.housingId}`
    case 'pay_rent_advance':
      return 'pay_rent_advance'
    case 'ask_rent_extension':
      return 'ask_rent_extension'
    case 'open_broker':
      return 'open_broker'
    case 'buy_stock':
      return `buy_stock:${action.stockId}_${action.quantity}`
    case 'sell_stock':
      return `sell_stock:${action.stockId}_${action.quantity}`
    case 'pawn_item':
      return `pawn:${action.item.id}`
    case 'redeem_item':
      return `redeem:${action.item.itemId}`
    case 'buy_pawn_item':
      return `buy_pawn:${action.item.itemId}`
    case 'change_clothes':
      return `change_clothes:${action.clothes}`
    case 'play_arcade':
      return 'play_arcade'
    case 'stroll_park':
      return 'stroll_park'
    case 'jog_park':
      return 'jog_park'
    case 'rest_bench':
      return 'rest_bench'
    case 'resolve_weekend':
      return `resolve_weekend:${action.cardId}`
    default:
      return 'unknown'
  }
}

function buildMoveId(nodeId: string, campaign: CampaignBundle): string {
  const node = campaign.map.nodes.find(n => n.id === nodeId)
  if (node?.buildingId) {
    const bDef = campaign.buildings.find(b => b.id === node.buildingId)
    if (bDef) {
      return `move:${bDef.id}`
    }
  }
  return `move:${nodeId}`
}

function buildWorkId(jobId: string, campaign: CampaignBundle): string {
  const job = campaign.jobs.find(j => j.id === jobId)
  if (job) {
    return `work:${job.id}`
  }
  return `work:${jobId}`
}

function buildApplyId(jobId: string, campaign: CampaignBundle): string {
  const job = campaign.jobs.find(j => j.id === jobId)
  if (job) {
    return `apply:${job.id}`
  }
  return `apply:${jobId}`
}
