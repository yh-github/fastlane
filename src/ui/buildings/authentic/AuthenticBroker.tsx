import { useRef, useState } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { EconomySimulationState, PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { quoteStock } from '../../../engine/quotes';
import { AuthenticButton, AuthenticMessage, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { listStyle } from '../../authentic/sierraStyle';
import { useAuthenticBuilding } from './useAuthenticBuilding';

const FOLDER = 'buildings/broker';
const COLORS = { color: '#000000', shadow: '#98b8e0' };

const INVESTMENTS = [
  { id: 'tbills', name: 'T-Bills', top: 27 },
  { id: 'gold', name: 'Gold', top: 40 },
  { id: 'silver', name: 'Silver', top: 53 },
  { id: 'pork_bellies', name: 'Pork Bellies', top: 66 },
  { id: 'blue_chip', name: 'Blue Chip Stocks', top: 79 },
  { id: 'penny_stocks', name: 'Penny Stocks', top: 92 },
];

/** Script 213, text 213. */
const NOT_ENOUGH_CASH = 'You do not have enough cash.';
const NO_SHARES = 'You do not own any shares.';
const T_BILL_FEE = "A $3 Broker's fee is deducted for the sale of each T-Bill.";
const HEADERS = [
  { text: 'Market', left: 112, top: 8 },
  { text: 'Value', left: 115, top: 16 },
  { text: 'Your', left: 154, top: 8 },
  { text: 'Holdings', left: 147, top: 16 },
];

interface AuthenticBrokerProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  onReturn?: () => void;
  campaign: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  economySimulation?: EconomySimulationState;
  rules?: GameRules;
}

/** Script 213, view 696. Nobody talks here; a notice shows what is wrong. */
export function AuthenticBroker({
  player, onAction, onClose, onReturn = onClose, campaign, turn = 1, economicIndex = 0, economySimulation, rules
}: AuthenticBrokerProps) {
  const [selected, setSelected] = useState(0);
  const hasExplainedFee = useRef(false);
  const { activeSpeech: notice, triggerSpeech: showNotice, clearSpeech: clearNotice } = useAuthenticBuilding({ enableTalker: false });

  const priceOf = (stockId: string): number => {
    const stock = campaign.stocks.find(s => s.id === stockId);
    if (!stock) throw new Error(`Campaign "${campaign.id}" has no stock "${stockId}"`);
    return quoteStock(stock, { campaign, rules, economicIndex, turn, economySimulation }).price;
  };
  const sharesOf = (stockId: string): number => {
    const stocks = player.inventory?.stocks;
    return (stockId === 'tbills' ? stocks?.tBills : stocks?.holdings?.[stockId]) || 0;
  };

  const stockId = INVESTMENTS[selected].id;

  const buy = () => {
    if ((player.money ?? 0) < priceOf(stockId)) showNotice(NOT_ENOUGH_CASH);
    else onAction({ type: 'buy_stock', stockId, quantity: 1 });
  };

  const sell = () => {
    if (sharesOf(stockId) <= 0) {
      showNotice(NO_SHARES);
      return;
    }
    onAction({ type: 'sell_stock', stockId, quantity: 1 });
    if (stockId === 'tbills' && !hasExplainedFee.current) {
      hasExplainedFee.current = true;
      showNotice(T_BILL_FEE);
    }
  };

  useAuthenticKeys(event => {
    const key = event.key.toUpperCase();
    const move = { ARROWDOWN: 1, ARROWUP: INVESTMENTS.length - 1 }[key];
    if (key === 'ESCAPE' || key === 'X' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onReturn();
    } else if (key === 'B') {
      event.preventDefault();
      buy();
    } else if (key === 'S') {
      event.preventDefault();
      sell();
    } else if (move) {
      event.preventDefault();
      setSelected(current => (current + move) % INVESTMENTS.length);
    } else if (INVESTMENTS[Number(key) - 1]) {
      event.preventDefault();
      setSelected(Number(key) - 1);
    }
  });

  return (
    <AuthenticWindow testId="authentic-broker">
      <Sprite testId="broker-bg" src={`${FOLDER}/bg.png`} left={0} top={0} width={183} height={112} />
      {HEADERS.map(({ text, left, top }) => (
        <span key={text} style={{ ...listStyle(COLORS), position: 'absolute', left: `${left}px`, top: `${top}px` }}>{text}</span>
      ))}
      {INVESTMENTS.map((investment, i) => (
        <button
          key={investment.id}
          type="button"
          data-testid={`broker-row-${investment.id}`}
          aria-pressed={i === selected}
          onClick={() => setSelected(i)}
          title={`${investment.name} (${i + 1})`}
          style={{
            position: 'absolute',
            left: '8px',
            top: `${investment.top}px`,
            width: '167px',
            height: '11px',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
          }}
        >
          <Sprite src={`${FOLDER}/names/${investment.id}.png`} alt={investment.name} left={0} top={0} width={99} height={11} />
          {i === selected && (
            <span style={{ position: 'absolute', left: 0, top: 0, width: '99px', height: '11px', boxSizing: 'border-box', border: '1px solid #fcfcfc' }} />
          )}
          <span
            data-testid={`stock-price-${investment.id}`}
            style={{ ...listStyle(COLORS), position: 'absolute', right: '39px', top: '4px' }}
          >
            {`$${priceOf(investment.id)}`}
          </span>
          <span
            data-testid={`stock-holdings-${investment.id}`}
            style={{ ...listStyle(COLORS), position: 'absolute', right: '8px', top: '4px' }}
          >
            {sharesOf(investment.id)}
          </span>
        </button>
      ))}
      <AuthenticButton testId="btn-broker-buy" name="buy" left={7} onClick={buy} label="Buy" title="Buy 1 share (B)" />
      <AuthenticButton testId="btn-broker-sell" name="sell" left={77} onClick={sell} label="Sell" title="Sell 1 share (S)" />
      <AuthenticButton testId="btn-broker-done" name="done" left={143} onClick={onReturn} label="Done" title="Done (Esc / D)" />
      {notice && <AuthenticMessage testId="broker-speech-bubble" onClick={clearNotice}>{notice}</AuthenticMessage>}
    </AuthenticWindow>
  );
}
