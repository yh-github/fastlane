/**
 * gameController.ts — View-agnostic game controller layer.
 *
 * Encapsulates the orchestration logic currently duplicated between
 * the GUI (useGameEngine.ts) and CLI (cli/index.ts). Both views
 * call engine functions directly — this controller sits between them.
 *
 * The controller does NOT manage React state or animations — those
 * are GUI concerns. It DOES manage: action dispatch with RNG sync,
 * building entry/exit state, and turn transitions.
 *
 * All functions are pure or return new state (immutable pattern
 * matching the engine).
 */

import type { GameState, PlayerState, GameEvent } from './gameState'
import type { CampaignBundle } from './dataLoader'
import { gameReducer, type GameAction, type ReducerContext } from './gameReducer'
import { processTurnStart } from './turnProcessor'
import { getAvailableActions, type ActionChoice } from './actionProvider'
import type { EngineDecision, ReplayContext } from './replayTypes'
import { Random } from '../utils/rng'
import { calcWealthProgress, calcEducationProgress, calcCareerProgress } from './statMath'
import { calcLiquidAssets } from './economyEngine'
import { spendHours } from './timeManager'
import { canEnterBuilding } from './buildingRules'
import { calcRequiredLessons } from './educationEngine'
import { processStreetRobbery } from './eventEngine'
import { type DebugAction, isDebugAction, applyDebugAction } from './debugActions'

// ─── Controller Types ───────────────────────────────────────────

/** Extended action type that includes controller-level actions */
export type ControllerAction =
  | GameAction
  | DebugAction
  | { type: 'enter_building' }
  | { type: 'exit_building' }
  | { type: 'end_turn' }

/** Result of processing an action through the controller */
export interface ActionResult {
  state: GameState
  insideBuilding: boolean
  actionLog?: GameEvent | GameEvent[]
  turnAdvanced: boolean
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
 * Handles enter_building, exit_building, end_turn, move (auto-enters),
 * and all game reducer actions with proper RNG synchronization.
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

  switch (action.type) {
    case 'enter_building': {
      const currentBuilding = campaign.map?.nodes?.find(n => n.id === player.position)?.buildingId
      if (currentBuilding) {
        const check = canEnterBuilding(currentBuilding, player, state.turn, campaign, state.rules)
        if (!check.canEnter) {
          return {
            state,
            insideBuilding: false,
            turnAdvanced: false,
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
      const newState = updatePlayerInState(state, playerIndex, updatedPlayer)
      return {
        state: newState,
        insideBuilding: true,
        turnAdvanced: false,
      }
    }

    case 'exit_building': {
      const currentBuilding = campaign.map?.nodes?.find(n => n.id === player.position)?.buildingId
      let updatedPlayer = player
      let outDecisions: EngineDecision[] = []
      const replayContext: ReplayContext = { inDecisions: inEngineDecisions, outDecisions }

      // In Classic mode (reenterCurrentLocationCost: true), exiting the building triggers the street mugging check outside Bank/Market
      if (
        state.rules.reenterCurrentLocationCost &&
        (currentBuilding === 'bank' || currentBuilding === 'blacks_market') &&
        (insideBuilding || player.turnFlags?.enteredBuildingThisTurn === currentBuilding)
      ) {
        const streetRobberyOnTurnEnd = state.rules.streetRobberyOnTurnEnd ?? true
        const canBeRobbed = player.hoursRemaining > 0 || (player.hoursRemaining <= 0 && streetRobberyOnTurnEnd)
        if (canBeRobbed) {
          const rng = new Random(state.rngState)
          const isForced = !!state.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId))
          updatedPlayer = processStreetRobbery(player, currentBuilding, state.turn, rng, campaign, replayContext, isForced)
          let nextDebugQueue = state.debugQueue
          if (isForced && nextDebugQueue) {
            nextDebugQueue = nextDebugQueue.filter(e => !(e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId)))
          }
          if (updatedPlayer.turnFlags?.enteredBuildingThisTurn) {
            const { enteredBuildingThisTurn: _e, ...restFlags } = updatedPlayer.turnFlags
            updatedPlayer = {
              ...updatedPlayer,
              turnFlags: restFlags
            }
          }
          return {
            state: {
              ...state,
              rngState: rng.getState(),
              debugQueue: nextDebugQueue,
              players: state.players.map((p, i) => i === playerIndex ? updatedPlayer : p)
            },
            insideBuilding: false,
            turnAdvanced: false,
            outEngineDecisions: outDecisions
          }
        }
      }

      if (state.rules.reenterCurrentLocationCost && updatedPlayer.turnFlags?.enteredBuildingThisTurn) {
        const { enteredBuildingThisTurn: _e, ...restFlags } = updatedPlayer.turnFlags
        updatedPlayer = {
          ...updatedPlayer,
          turnFlags: restFlags
        }
      }

      return {
        state: updatedPlayer === player ? state : updatePlayerInState(state, playerIndex, updatedPlayer),
        insideBuilding: false,
        turnAdvanced: false,
      }
    }

    case 'end_turn': {
      let outDecisions: EngineDecision[] = []
      const replayContext: ReplayContext = { inDecisions: inEngineDecisions, outDecisions }
      let currentState = state
      const streetRobberyOnTurnEnd = state.rules.streetRobberyOnTurnEnd ?? true
      const currentBuilding = campaign.map?.nodes?.find(n => n.id === player.position)?.buildingId
      const wasInside = insideBuilding || (player.turnFlags?.enteredBuildingThisTurn === currentBuilding && currentBuilding != null)

      if (streetRobberyOnTurnEnd && wasInside && (currentBuilding === 'bank' || currentBuilding === 'blacks_market')) {
        const rng = new Random(state.rngState)
        const isForced = !!state.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId))
        const updatedPlayer = processStreetRobbery(player, currentBuilding, state.turn, rng, campaign, replayContext, isForced)
        let nextDebugQueue = state.debugQueue
        if (isForced && nextDebugQueue) {
          nextDebugQueue = nextDebugQueue.filter(e => !(e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId)))
        }
        currentState = {
          ...state,
          rngState: rng.getState(),
          debugQueue: nextDebugQueue,
          players: state.players.map((p, i) => i === playerIndex ? updatedPlayer : p)
        }
      }
      const newState = processTurnStart(currentState, campaign, replayContext)
      return {
        state: newState,
        insideBuilding: false,
        turnAdvanced: true,
        outEngineDecisions: outDecisions
      }
    }

    case 'move': {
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
      let newState = updatePlayerInState(state, playerIndex, result.updatedPlayer)
      newState = { ...newState, rngState: rng.getState() }
      if (result.updatedPawnShopItemsForSale) {
        newState = { ...newState, pawnShopItemsForSale: result.updatedPawnShopItemsForSale }
      }
      if (result.updatedDebugQueue !== undefined) {
        newState = { ...newState, debugQueue: result.updatedDebugQueue }
      }
      const destNode = campaign.map?.nodes?.find(n => n.id === result.updatedPlayer.position)
      const enteredDest = Boolean(
        destNode?.buildingId && result.updatedPlayer.turnFlags?.enteredBuildingThisTurn === destNode.buildingId
      )
      const moveFailed =
        Array.isArray(result.actionLog)
          ? result.actionLog.some(e => e.key?.includes('.error.'))
          : Boolean(result.actionLog?.key?.includes('.error.'))
      return {
        state: newState,
        insideBuilding: moveFailed ? insideBuilding : enteredDest,
        actionLog: result.actionLog,
        turnAdvanced: false,
        outEngineDecisions: result.outEngineDecisions
      }
    }

    default: {
      if (isDebugAction(action)) {
        return {
          state: applyDebugAction(state, action, campaign),
          insideBuilding,
          turnAdvanced: false,
        }
      }
      // All other GameAction types — dispatch through gameReducer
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
      const result = gameReducer(player, action as GameAction, context)
      let newState = updatePlayerInState(state, playerIndex, result.updatedPlayer)
      newState = { ...newState, rngState: rng.getState() }
      if (result.updatedPawnShopItemsForSale) {
        newState = { ...newState, pawnShopItemsForSale: result.updatedPawnShopItemsForSale }
      }
      return {
        state: newState,
        insideBuilding,
        actionLog: result.actionLog,
        turnAdvanced: false,
        outEngineDecisions: result.outEngineDecisions
      }
    }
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
  const liquidAssets = calcLiquidAssets(player, campaign, state.economicIndex, state.turn, state.economySimulation)
  const wealthProgress = calcWealthProgress(liquidAssets)
  const educationProgress = calcEducationProgress(player.degrees.length)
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
      return `pay_rent_advance_${action.amount}`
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
