import { useState } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { EconomySimulationState, PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { calcLoanAssessment } from '../../../engine/statMath';
import { canAffordAction } from '../../../engine/timeManager';
import { AuthenticButton, AuthenticListLine, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { BANK_DIALOGUE, BANK_GREETINGS } from './bankData';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';
import { useQuestion } from './useQuestion';

const FOLDER = 'buildings/bank';
const COLORS = { color: '#000000', shadow: '#b8b8b8' };
/** Most the teller takes or gives at once, and one loan payment. */
const LARGEST_TRANSFER = 100;
const LOAN_PAYMENT = 50;

interface AuthenticBankProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  economySimulation?: EconomySimulationState;
  rules?: GameRules;
  onSeeBroker?: () => void;
}

/** Script 204, views 804, 354 and 704. */
export function AuthenticBank({
  player, onAction, onClose, campaign, turn = 1, economicIndex = 0, economySimulation, rules, onSeeBroker
}: AuthenticBankProps) {
  const isCdrom = campaign.id === '1990_classic_cdrom';
  const {
    activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer
  } = useAuthenticBuilding({ isCdrom, greetings: BANK_GREETINGS });
  const { job, clockCel, work, hideClock } = useAuthenticWork({
    player, campaign, buildingId: 'bank', onAction, triggerSpeech, addAnimTimer
  });
  const { ask, handleQuestionKey, renderSpeech } = useQuestion();
  const [piggyCel, setPiggyCel] = useState(0);

  /** Money falls into the piggy bank, or comes back out. */
  const animatePiggy = (cels: number[]) => {
    hideClock();
    cels.forEach((cel, i) => addAnimTimer(() => setPiggyCel(cel), i * 80));
  };
  const moneyIn = () => animatePiggy([0, 1, 2, 3, 4, 0]);
  const moneyOut = () => animatePiggy([4, 3, 2, 1, 0]);

  // The 1990 scripts serve a customer with any time left; the other editions want the full cost
  const hasTimeFor = (cost: number) => canAffordAction(player, cost, !rules?.exactSierraRules);

  const money = player.money ?? 0;
  const savings = player.bankSavings ?? 0;
  const loan = player.loanDebt ?? 0;

  const deposit = () => {
    if (money <= 0) {
      triggerSpeech(BANK_DIALOGUE.depositNoCash);
      return;
    }
    onAction({ type: 'bank_transaction', amount: Math.min(LARGEST_TRANSFER, money) });
    moneyIn();
    triggerSpeech(BANK_DIALOGUE.depositThankYou);
  };

  const withdraw = () => {
    if (savings <= 0) {
      triggerSpeech(BANK_DIALOGUE.withdrawNoSavings);
      return;
    }
    onAction({ type: 'bank_transaction', amount: -Math.min(LARGEST_TRANSFER, savings) });
    moneyOut();
    triggerSpeech(BANK_DIALOGUE.withdrawPenalty);
  };

  const payLoan = () => {
    if (loan <= 0) {
      triggerSpeech(BANK_DIALOGUE.loanPaymentNoLoan);
      return;
    }
    if (money < Math.min(LOAN_PAYMENT, loan)) {
      triggerSpeech(BANK_DIALOGUE.notEnoughCash);
      return;
    }
    onAction({ type: 'pay_loan' });
    moneyIn();
    triggerSpeech(BANK_DIALOGUE.loanPaymentThankYou);
  };

  const applyForLoan = () => {
    if (!hasTimeFor(campaign.config?.timeRules?.loanCost ?? 2)) {
      triggerSpeech(BANK_DIALOGUE.loanNoTime);
      return;
    }
    const { eligible, estimatedAmount } = calcLoanAssessment(player, campaign, turn, rules, { economicIndex, economySimulation });
    if (!eligible || estimatedAmount <= 0) {
      onAction({ type: 'take_loan' });
      triggerSpeech(loan > 0 ? BANK_DIALOGUE.loanIneligibleExtend : BANK_DIALOGUE.loanIneligible, 3800);
      return;
    }
    ask({
      text: loan > 0 ? BANK_DIALOGUE.loanExtendPrompt(estimatedAmount) : BANK_DIALOGUE.loanGrantPrompt(estimatedAmount),
      slug: 'loan',
      onYes: () => {
        onAction({ type: 'take_loan' });
        moneyOut();
        triggerSpeech(BANK_DIALOGUE.loanApproved(estimatedAmount), 3500);
      },
      onNo: () => {
        // The talk with the loan officer has already taken its time
        if (rules?.exactSierraRules) onAction({ type: 'take_loan', decline: true });
        triggerSpeech(BANK_DIALOGUE.loanDeclinedOffer);
      },
    });
  };

  const seeBroker = () => {
    if (!hasTimeFor(campaign.config?.timeRules?.brokerCost ?? 2)) triggerSpeech(BANK_DIALOGUE.brokerNoTime);
    else if (onSeeBroker) onSeeBroker();
    else onAction({ type: 'open_broker' });
  };

  const withAmount = (label: string, amount: number) => (amount > 0 ? `${label}  $${amount}` : label);
  const menu = [
    { id: 'deposit', left: 97, top: 35, label: withAmount('Deposit', Math.min(LARGEST_TRANSFER, money)), onClick: deposit },
    { id: 'withdraw', left: 92, top: 50, label: withAmount('Withdraw', Math.min(LARGEST_TRANSFER, savings)), onClick: withdraw },
    { id: 'loan_payment', left: loan > 0 ? 84 : 94, top: 65, label: withAmount('Loan Payment', Math.min(LOAN_PAYMENT, loan)), onClick: payLoan },
    { id: 'apply_loan', left: 93, top: 80, label: 'Apply For Loan', onClick: applyForLoan },
    { id: 'see_broker', left: 95, top: 95, label: 'See The Broker', onClick: seeBroker },
  ];

  useAuthenticKeys(event => {
    if (handleQuestionKey(event)) return;
    const key = event.key.toUpperCase();
    if (key === 'ESCAPE' || key === 'X' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    } else {
      menu[Number(key) - 1]?.onClick();
    }
  });

  return (
    <AuthenticWindow testId="authentic-bank">
      <Sprite src={`${FOLDER}/bg.png`} left={0} top={0} width={183} height={112} />
      <Sprite
        testId="bank-talker"
        src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Teller"
        left={0}
        top={0}
        width={68}
        height={isCdrom ? 55 : 58}
      />
      <div data-testid="bank-piggy">
        <Sprite src={`${FOLDER}/desk/piggy_${piggyCel}.png`} alt="Piggy bank" left={0} top={57} width={68} height={55} />
      </div>
      {menu.map((option, i) => (
        <AuthenticListLine
          key={option.id}
          testId={`bank-option-${option.id}`}
          left={option.left}
          top={option.top}
          label={option.label}
          colors={COLORS}
          onClick={option.onClick}
          title={`${option.label} (${i + 1})`}
        />
      ))}
      <TimeClock testId="bank-punch-card" cel={clockCel} left={0} top={57} />
      {job && <AuthenticButton testId="btn-bank-work" name="work" left={77} onClick={work} label="Work" title="Work shift (W)" />}
      <AuthenticButton testId="btn-bank-done" name="done" left={144} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {renderSpeech({ testId: 'bank-speech-bubble', speaker: 'left', speech: activeSpeech, onDismiss: clearSpeech })}
    </AuthenticWindow>
  );
}
