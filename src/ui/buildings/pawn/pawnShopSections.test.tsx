import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { loadCampaign, type CampaignBundle } from '../../../engine/dataLoader';
import { createInitialGameState, type PawnedItem, type PlayerState } from '../../../engine/gameState';
import { getPawnShopWeeklyStock, getPawnStockSlotKey, isBrokenStock } from '../../../engine/shopStock';
import { PawnShop } from '../PawnShop';

type ShopProps = Partial<Parameters<typeof PawnShop>[0]>;

let campaign: CampaignBundle;
beforeAll(async () => {
  campaign = await loadCampaign('advanced');
});

function openShop({ player = {}, inventory = {}, ...props }: Omit<ShopProps, 'player'> & {
  player?: Partial<PlayerState>;
  inventory?: Partial<PlayerState['inventory']>;
} = {}) {
  const [base] = createInitialGameState(campaign, [{ name: 'Alice', isAi: false, goals: { wealth: 50, happiness: 50, education: 50, career: 50 } }], 'node_low_cost', undefined, 1).players;
  const onAction = vi.fn();
  const { container } = render(
    <PawnShop
      player={{ ...base, money: 5000, ...player, inventory: { ...base.inventory, ...inventory } }}
      onAction={onAction}
      campaign={campaign}
      rules={{ ...campaign.config.gameRules, pawnRummageBins: true }}
      {...props}
    />
  );
  const row = (target: string) => container.querySelector<HTMLElement>(`[data-action-target="${target}"]`)!;
  return { onAction, row };
}

const pawned: PawnedItem = { itemId: 'color_tv', originalPrice: 400, redeemCost: 200, weekPawned: 1, ownerId: 'p1' };

/** A week with a broken appliance on display. */
function findBrokenStock() {
  for (let week = 1; week < 100; week++) {
    const stock = getPawnShopWeeklyStock(campaign, week, 'p1', 1);
    const slot = stock.findIndex(isBrokenStock);
    if (slot !== -1) return { stock, item: stock[slot], slotKey: getPawnStockSlotKey(stock[slot], slot) };
  }
  throw new Error('No broken stock in 100 weeks');
}

describe('pawn shop sections', () => {
  it('buys from the weekly display: broken goods by slot, everything else as normal goods', () => {
    const { stock, item, slotKey } = findBrokenStock();
    const { onAction, row } = openShop({ availableItems: stock });

    fireEvent.click(row(`buy-${item.id}`));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'buy_pawn_item', slotKey, item: { itemId: item.id } });

    const other = stock.find(i => !isBrokenStock(i))!;
    fireEvent.click(row(`buy-${other.id}`));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'buy', itemId: other.id });
  });

  it('marks a broken appliance as sold once bought this week', () => {
    const { stock, item, slotKey } = findBrokenStock();
    const { turnFlags } = createInitialGameState(campaign, [{ name: 'A', isAi: false, goals: { wealth: 1, happiness: 1, education: 1, career: 1 } }], 'node_low_cost', undefined, 1).players[0];
    const { onAction, row } = openShop({ availableItems: stock, player: { turnFlags: { ...turnFlags, purchasedPawnStockKeys: [slotKey] } } });

    expect(row(`buy-${item.id}`)).toHaveTextContent('Sold Out');
    fireEvent.click(row(`buy-${item.id}`));
    expect(onAction).not.toHaveBeenCalled();
  });

  it('sells forfeited belongings, unless they cost too much', () => {
    const rich = openShop({ pawnShopItemsForSale: [pawned] });
    fireEvent.click(rich.row('buy-pawn-color_tv'));
    expect(rich.onAction).toHaveBeenCalledWith({ type: 'buy_pawn_item', item: pawned });
    cleanup();

    const poor = openShop({ pawnShopItemsForSale: [pawned], player: { money: 0 } });
    expect(poor.row('buy-pawn-color_tv')).toHaveClass('interaction-item--disabled');
    fireEvent.click(poor.row('buy-pawn-color_tv'));
    expect(poor.onAction).not.toHaveBeenCalled();
  });

  it('pawns and redeems on the second tab', () => {
    const { onAction, row } = openShop({
      inventory: { appliances: [{ id: 'microwave', condition: 'new', isBroken: true }], pawnedItems: [pawned] } as Partial<PlayerState['inventory']>,
    });
    expect(row('pawn-microwave')).toBeNull();
    expect(screen.getByTestId('tab-pawnshop-pawn')).toHaveTextContent('(1)');
    fireEvent.click(screen.getByTestId('tab-pawnshop-pawn'));

    expect(row('pawn-microwave')).toHaveTextContent('Broken');
    fireEvent.click(row('pawn-microwave'));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'pawn_item', item: expect.objectContaining({ id: 'microwave', isBroken: true }) });

    fireEvent.click(row('redeem-color_tv'));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'redeem_item', item: pawned });
  });

  it('sells curios in bulk, and shows no curio card without curios', () => {
    const { onAction, row } = openShop({ initialTab: 'pawn', inventory: { knickKnacks: 4, uninspectedKnickKnacks: 2 } });
    for (const [target, count] of [['1', 1], ['5', 5], ['all', 6]] as const) {
      fireEvent.click(row(`pawn-knick-knack-${target}`));
      expect(onAction).toHaveBeenLastCalledWith({ type: 'pawn_knick_knacks', count });
    }
    cleanup();

    openShop({ initialTab: 'pawn', inventory: { knickKnacks: 0, uninspectedKnickKnacks: 0 } });
    expect(screen.queryByTestId('pawn-knick-knacks-card')).not.toBeInTheDocument();
  });

  it('offers the junk bins, then what was found in them', () => {
    const first = openShop({ player: { hoursRemaining: 10 } });
    fireEvent.click(screen.getByTestId('rummage-pawn-shop-btn'));
    expect(first.onAction).toHaveBeenCalledWith({ type: 'rummage_pawn_shop' });
    cleanup();

    const { stock } = findBrokenStock();
    const found = openShop({ player: { hoursRemaining: 10, pendingPawnRummage: [stock[0]] } });
    expect(screen.queryByTestId('pawn-rummage-trigger')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('buy-rummage-item-0'));
    expect(found.onAction).toHaveBeenLastCalledWith({ type: 'buy_rummage_item', itemIndex: 0 });
    fireEvent.click(screen.getByTestId('pass-pawn-rummage-btn'));
    expect(found.onAction).toHaveBeenLastCalledWith({ type: 'close_rummage' });
  });
});
