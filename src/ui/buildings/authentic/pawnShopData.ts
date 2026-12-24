/** Script 212: the pawnbroker's lines. */
import { sierraLine, sierraLines } from '../../authentic/sierraText';

export const PAWN_SHOP_DIALOGUE = {
  greetings: sierraLines('212', 0, 7),
  thanks: sierraLines('212', 8, 15),
  noItemsToSell: sierraLine('212', 20),
  noRedeemable: sierraLine('212', 21),
  noPawned: sierraLine('212', 22),
  offer: (amount: number, item: string) => sierraLine('212', 25, amount, item),
};

const NOT_ENOUGH_CASH = sierraLine('212', 16);

/** The clerk's words for each reason the engine turns a deal down. */
export const PAWN_SHOP_REFUSALS: Record<string, string> = {
  'action.error.pawnShopFull': sierraLine('212', 23),
  'action.error.pawnShopHasDuplicate': sierraLine('212', 24),
  'action.error.notEnoughMoney': NOT_ENOUGH_CASH,
  'action.error.notEnoughMoneyBuyBack': NOT_ENOUGH_CASH,
  'action.error.notEnoughMoneyBuyPawn': NOT_ENOUGH_CASH,
};

/** The pictures shown for a redeemed or bought item: Socket City's own (view 708). */
export const PAWN_PICTURES: Record<string, string> = {
  refrigerator: '1_0',
  freezer: '1_1',
  stove: '1_2',
  color_tv: '1_3',
  vcr: '1_4',
  stereo: '1_5',
  microwave: '1_6',
  hot_tub: '1_7',
  computer: '1_8',
};
