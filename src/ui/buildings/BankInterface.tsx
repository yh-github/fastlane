import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../engine/dataLoader';
import type { GameRules, EconomySimulationState } from '../../engine/gameState';
import { quoteStock } from '../../engine/quotes';
import { formatHours, calcLoanAssessment } from '../../engine/statMath';
import { calcLoanPaymentDetails } from '../../engine/actions/financeActions';
import { ActionReasonModal } from './ActionReasonModal';
import type { InteractionProps } from './types';
import { BankTransactionDialog } from './bank/BankTransactionDialog';
import { LoanPaymentDialog } from './bank/LoanPaymentDialog';
import { StockTradeRow } from './bank/StockTradeRow';

export interface BankInterfaceProps extends InteractionProps {
  campaign?: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  rules?: GameRules;
  economySimulation?: EconomySimulationState;
  activeTab?: 'banking' | 'stocks' | 'loans';
  onTabChange?: (tab: 'banking' | 'stocks' | 'loans') => void;
  compact?: boolean;
}

export function BankInterface({
  player,
  onAction,
  campaign,
  turn = 1,
  economicIndex = 0,
  rules,
  economySimulation,
  activeTab,
  onTabChange,
  compact = false
}: BankInterfaceProps) {
  const { t } = useTranslation();
  const [internalTab, setInternalTab] = useState<'banking'|'stocks'|'loans'>('banking');
  const tab = activeTab ?? internalTab;
  const setTab = onTabChange ?? setInternalTab;
  const [bankDialogMode, setBankDialogMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [reasonMsg, setReasonMsg] = useState<string | null>(null);

  const loanPaymentAmount = campaign?.config?.economyRules?.loanPaymentAmount ?? 50;
  const loanDetails = calcLoanPaymentDetails(player.loanDebt || 0, rules, campaign?.config?.economyRules);
  const [showLoanDialog, setShowLoanDialog] = useState(false);
  const assessment = calcLoanAssessment(player, campaign, turn, rules, { economicIndex, economySimulation });

  const canDeposit = player.money > 0;
  const canWithdraw = player.bankSavings > 0;

  const handleDepositClick = () => {
    if (!canDeposit) {
      setReasonMsg(t('bank.noCash', { defaultValue: "You don't have any cash to deposit." }));
    } else {
      setBankDialogMode('deposit');
    }
  };

  const handleWithdrawClick = () => {
    if (!canWithdraw) {
      setReasonMsg(t('bank.noSavings', { defaultValue: "You don't have any bank savings to withdraw." }));
    } else {
      setBankDialogMode('withdraw');
    }
  };
  
  return (
    <div className={`interaction-panel ${compact ? 'interaction-panel--compact' : ''}`}>
      {!onTabChange && (
        <div style={{ display: 'flex', gap: '10px', marginBottom: compact ? '8px' : '15px' }}>
          <button onClick={() => setTab('banking')} style={{ fontWeight: tab === 'banking' ? 'bold' : 'normal' }}>{t('bank.tabBanking', { defaultValue: 'Bank' })}</button>
          {(!campaign || !campaign.stocks || campaign.stocks.length > 0) && (
            <button 
              data-testid="tab-stocks"
              onClick={() => {
                if (tab !== 'stocks') {
                  onAction({ type: 'open_broker' });
                }
                setTab('stocks');
              }} 
              style={{ fontWeight: tab === 'stocks' ? 'bold' : 'normal' }}
            >
              {t('bank.tabStocks', { defaultValue: 'Stocks' })}
            </button>
          )}
          <button onClick={() => setTab('loans')} style={{ fontWeight: tab === 'loans' ? 'bold' : 'normal' }}>{t('bank.tabLoans', { defaultValue: 'Loans' })}</button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: compact ? '10px' : '20px' }}>
        <div>
          <strong>{t('bank.cash', { defaultValue: 'Cash:' })}</strong> ${player.money}
        </div>
        {tab === 'banking' && (
          <div>
            <strong>{t('bank.savings', { defaultValue: 'Savings:' })}</strong> 🏦${player.bankSavings}
          </div>
        )}
        {tab === 'loans' && (
          <div style={{ display: 'flex', gap: '15px' }}>
            <div>
              <strong>{t('bank.debt', { defaultValue: 'Debt:' })}</strong> ${player.loanDebt || 0}
            </div>
            {player.loanDebt > 0 && player.loanPaymentDeadline > 0 && (
              <div>
                <strong>{t('bank.due', { defaultValue: 'Due:' })}</strong> {t('dashboard.turn', { turn: player.loanPaymentDeadline, defaultValue: `Week ${player.loanPaymentDeadline}` })}
                {player.loanPaymentDeadline < turn && (
                  <span style={{ color: '#ef4444', fontWeight: 'bold', marginInlineStart: '6px' }}>({t('bank.overdue', { defaultValue: 'OVERDUE' })})</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      {tab === 'banking' && (
        <div 
          className="bank-actions-grid"
          style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr', 
            gap: compact ? '6px' : '14px', 
            marginTop: compact ? '4px' : '12px' 
          }}
        >
          <button 
            data-testid="btn-bank-deposit"
            onClick={handleDepositClick}
            className="bank-action-btn"
            style={{
              padding: compact ? '5px 10px' : '12px 18px',
              background: canDeposit ? '#2ecc71' : '#555',
              color: canDeposit ? '#000' : '#aaa',
              border: 'none',
              borderRadius: compact ? '6px' : '8px',
              fontWeight: 'bold',
              fontSize: compact ? '12px' : '14px',
              cursor: canDeposit ? 'pointer' : 'not-allowed',
              opacity: canDeposit ? 1 : 0.6,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '6px' : '10px'
            }}
          >
            <span style={{ fontSize: compact ? '0.95rem' : '1.35rem' }}>📥</span>
            <span>{t('bank.depositBtn', { defaultValue: 'Deposit' })}</span>
          </button>
          <button 
            data-testid="btn-bank-withdraw"
            onClick={handleWithdrawClick}
            className="bank-action-btn"
            style={{
              padding: compact ? '5px 10px' : '12px 18px',
              background: canWithdraw ? '#3498db' : '#555',
              color: canWithdraw ? '#fff' : '#aaa',
              border: 'none',
              borderRadius: compact ? '6px' : '8px',
              fontWeight: 'bold',
              fontSize: compact ? '12px' : '14px',
              cursor: canWithdraw ? 'pointer' : 'not-allowed',
              opacity: canWithdraw ? 1 : 0.6,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '6px' : '10px'
            }}
          >
            <span style={{ fontSize: compact ? '0.95rem' : '1.35rem' }}>📤</span>
            <span>{t('bank.withdrawBtn', { defaultValue: 'Withdraw' })}</span>
          </button>
        </div>
      )}

      {reasonMsg && (
        <ActionReasonModal 
          title={t('bank.unavailable', { defaultValue: 'Bank Action Unavailable' })}
          reason={reasonMsg} 
          onClose={() => setReasonMsg(null)} 
        />
      )}

      {bankDialogMode && (
        <BankTransactionDialog
          mode={bankDialogMode}
          playerCash={player.money}
          playerSavings={player.bankSavings}
          onConfirm={(amount) => {
            const finalAmount = bankDialogMode === 'deposit' ? amount : -amount;
            onAction({ type: 'bank_transaction', amount: finalAmount });
            setBankDialogMode(null);
          }}
          onClose={() => setBankDialogMode(null)}
        />
      )}

      {tab === 'stocks' && (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fit, minmax(180px, 1fr))' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: compact ? '6px' : '10px' }}>
          {(campaign?.stocks ?? []).map(stock => {
            const quote = quoteStock(stock, { campaign, rules, economicIndex, turn, economySimulation });
            const owned = stock.id === 'tbills' 
              ? (player.inventory?.stocks?.tBills || 0)
              : (player.inventory?.stocks?.holdings?.[stock.id] || 0);

            return <StockTradeRow key={stock.id} stock={stock} quote={quote} owned={owned} playerMoney={player.money} onAction={onAction} />;
          })}
        </div>
      )}

      {tab === 'loans' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '14px', marginTop: compact ? '6px' : '10px' }}>
          {rules?.helpfulUI && (
            <div 
              data-testid="helpful-loan-assessment"
              style={{
                background: assessment.eligible ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${assessment.eligible ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                borderRadius: '8px',
                padding: compact ? '8px 12px' : '14px 16px',
                fontSize: compact ? '12px' : '13px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: compact ? '4px' : '8px' }}>
                <span style={{ fontWeight: 'bold', fontSize: compact ? '13px' : '14px', color: assessment.eligible ? '#4ade80' : '#f87171' }}>
                  📊 {t('bank.approvalChance', { defaultValue: 'Approval Chance:' })} {assessment.approvalChance}% ({assessment.eligible ? t('bank.approved', { defaultValue: 'Approved' }) : t('bank.refused', { defaultValue: 'Refused' })})
                </span>
                <span style={{ fontWeight: 'bold', fontSize: compact ? '13px' : '15px', color: assessment.eligible ? '#38bdf8' : '#9ca3af' }}>
                  {t('bank.likelyLoan', { defaultValue: 'Likely Loan:' })} ${assessment.estimatedAmount}
                </span>
              </div>
              <div style={{ color: '#e5e7eb', marginBottom: compact ? '4px' : '8px' }}>
                {t(`bank.loan_${assessment.reason ?? 'approved'}`, {
                  amount: assessment.estimatedAmount,
                  liquidity: assessment.liquidity,
                  risk: assessment.risk,
                  defaultValue: assessment.reasonText
                })}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '8px' : '14px', fontSize: compact ? '11px' : '12px', color: '#9ca3af', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: compact ? '4px' : '8px' }}>
                <span>💼 {t('bank.wage', { defaultValue: 'Wage:' })} {player.currentJobId
                  ? t('jobBoard.perHour', { wage: player.currentWage, defaultValue: `$${player.currentWage}/hr` })
                  : t('jobBoard.unemployed', { defaultValue: 'Unemployed' })}</span>
                <span>💧 {t('bank.liquidity', { defaultValue: 'Liquidity Score:' })} {assessment.liquidity.toFixed(2)}</span>
                <span>⚠️ {t('bank.risk', { defaultValue: 'Risk Factor:' })} {assessment.risk.toFixed(2)}</span>
                {player.timesDefaulted > 0 && (
                  <span style={{ color: '#f87171' }}>🚨 {t('bank.defaults', { defaultValue: 'Past Defaults:' })} {player.timesDefaulted}</span>
                )}
                <span>
                  📅 {player.loanDebt > 0
                    ? t('bank.minDue', { amount: loanDetails.minRequiredPayment, defaultValue: `Min Due to Count: $${loanDetails.minRequiredPayment}/cycle` })
                      + (rules?.versionClass === 'advanced' ? ` ${t('bank.minDueRule', { defaultValue: '(20% of debt, $50 min)' })}` : '')
                    : rules?.versionClass === 'advanced'
                      ? t('bank.termsAdvanced', { defaultValue: 'Terms: Min 20% ($50 floor) on Week 4' })
                      : t('bank.terms', { amount: loanPaymentAmount, defaultValue: `Terms: $${loanPaymentAmount}/mo on Week 4` })}
                </span>
                {player.loanDebt > 0 && player.turnFlags?.loanPaidThisTurn && (
                  <span style={{ color: '#4ade80', fontWeight: 'bold' }}>✓ {t('bank.cycleMet', { defaultValue: 'Cycle Payment Met' })}</span>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: rules?.helpfulUI ? '1fr 1fr 1fr' : '1fr 1fr', gap: compact ? '8px' : '12px' }}>
            <button 
              onClick={() => onAction({ type: 'take_loan' })}
              style={{ 
                padding: compact ? '8px 10px' : '14px', 
                borderRadius: '8px',
                fontSize: compact ? '12px' : undefined,
                border: rules?.helpfulUI && !assessment.eligible ? '1px solid rgba(239, 68, 68, 0.5)' : undefined
              }}
            >
              📝 {rules?.helpfulUI 
                ? (assessment.eligible 
                    ? `${t('bank.applyLoanBasic', { defaultValue: 'Apply for Loan' })} (+$${assessment.estimatedAmount}) (⏳ ${formatHours(campaign?.config?.timeRules?.loanCost ?? 2)})`
                    : `${t('bank.applyLoanBasic', { defaultValue: 'Apply for Loan' })} (${t('bank.refused', { defaultValue: 'Refused' })}) (⏳ ${formatHours(campaign?.config?.timeRules?.loanCost ?? 2)})`)
                : t('bank.applyLoanBasic', { defaultValue: 'Apply for Loan' })
              }
            </button>
            <button 
              onClick={() => onAction({ type: 'pay_loan' })} 
              disabled={(player.loanDebt || 0) <= 0}
              style={{ 
                padding: compact ? '8px 10px' : '14px', 
                borderRadius: '8px',
                fontSize: compact ? '12px' : undefined,
                opacity: (player.loanDebt || 0) <= 0 ? 0.5 : 1,
                cursor: (player.loanDebt || 0) <= 0 ? 'not-allowed' : 'pointer'
              }}
            >
              {t('bank.makePayment', { amount: loanDetails.minRequiredPayment || loanPaymentAmount, defaultValue: `Make Loan Payment ($${loanDetails.minRequiredPayment || loanPaymentAmount} or remainder)` })}
            </button>
            {rules?.helpfulUI && (
              <button
                type="button"
                data-testid="btn-loan-custom-pay"
                disabled={(player.loanDebt || 0) <= 0}
                onClick={() => setShowLoanDialog(true)}
                style={{
                  padding: compact ? '8px 10px' : '14px',
                  borderRadius: '8px',
                  fontSize: compact ? '12px' : undefined,
                  opacity: (player.loanDebt || 0) <= 0 ? 0.5 : 1,
                  cursor: (player.loanDebt || 0) <= 0 ? 'not-allowed' : 'pointer',
                  border: (player.loanDebt || 0) > 0 ? '1px solid rgba(56, 189, 248, 0.5)' : undefined
                }}
              >
                💵 {t('bank.customRepay', { defaultValue: 'Custom / Pay Full...' })}
              </button>
            )}
          </div>

          {showLoanDialog && player.loanDebt > 0 && (
            <LoanPaymentDialog
              loanDebt={player.loanDebt}
              playerMoney={player.money}
              rules={rules}
              economyRules={campaign?.config?.economyRules}
              alreadyPaidThisTurn={Boolean(player.turnFlags?.loanPaidThisTurn)}
              onConfirm={(amount) => {
                onAction({ type: 'pay_loan', amount });
                setShowLoanDialog(false);
              }}
              onClose={() => setShowLoanDialog(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
