// @vitest-environment jsdom
/** The clerks must not thank the player for a deal the engine turned down. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { loadCampaign, type CampaignBundle } from '../../../engine/dataLoader';
import { gameReducer } from '../../../engine/gameReducer';
import { createInitialGameState, type GameState, type PawnedItem } from '../../../engine/gameState';
import { Random } from '../../../utils/rng';
import { AuthenticPawnShop } from './AuthenticPawnShop';
import { AuthenticUniversity } from './AuthenticUniversity';
import { PAWN_SHOP_DIALOGUE } from './pawnShopData';

const goals = { wealth: 50, happiness: 50, education: 50, career: 50 };
const tv: PawnedItem = { itemId: 'color_tv', originalPrice: 400, redeemCost: 200, weekPawned: 1, ownerId: 'player_0' };

let campaign: CampaignBundle;
let state: GameState;

/** Props that send every action through the real engine. */
const props = () => ({
  player: state.players[0],
  campaign,
  rules: state.rules,
  economicIndex: 0,
  onClose: vi.fn(),
  onAction: vi.fn(async (action: any) => gameReducer(state.players[0], action, {
    campaign, rules: state.rules, turn: 1, economicIndex: 0, rng: new Random(5), state,
  }).actionLog),
});

const press = (testId: string) => act(async () => { fireEvent.click(screen.getByTestId(testId)); });

beforeEach(async () => {
  campaign = await loadCampaign('1990_classic_floppy');
  state = createInitialGameState(campaign, [{ name: 'P', isAi: false, goals }], campaign.housing[0].homeNodeId, {}, 7);
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); });

describe('pawn shop clerk', () => {
  const said = () => screen.getByTestId('pawn-shop-speech-bubble').textContent;

  it.each([
    [0, /do not have enough cash/],
    [5000, null],
  ])('answers a player with $%i who redeems an item', async (money, refusal) => {
    state.players[0].money = money;
    state.players[0].inventory.pawnedItems = [tv];
    render(<AuthenticPawnShop {...props()} />);
    await press('btn-redeem-mode');
    await press('redeem-item-color_tv');
    if (refusal) expect(said()).toMatch(refusal);
    else expect(PAWN_SHOP_DIALOGUE.thanks).toContain(said());
  });

  it.each([
    [0, /do not have enough cash/],
    [5000, null],
  ])('answers a player with $%i who buys a pawned item', async (money, refusal) => {
    state.players[0].money = money;
    state.pawnShopItemsForSale = [tv];
    render(<AuthenticPawnShop {...props()} pawnShopItemsForSale={state.pawnShopItemsForSale} />);
    await press('btn-buy-mode');
    await press('buy-pawn-item-color_tv');
    if (refusal) expect(said()).toMatch(refusal);
    else expect(PAWN_SHOP_DIALOGUE.thanks).toContain(said());
  });
});

describe('university clerk', () => {
  it.each([
    [0, /do not have enough cash/],
    [5000, /You may select/],
  ])('answers a player with $%i who enrolls', async (money, answer) => {
    state.players[0].money = money;
    render(<AuthenticUniversity {...props()} />);
    await press('btn-university-enroll');
    await press('btn-enroll-yes');
    expect(screen.getByTestId('university-speech-bubble')).toHaveTextContent(answer);
  });
});
