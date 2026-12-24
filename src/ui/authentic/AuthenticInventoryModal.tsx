/** AuthenticInventoryModal.tsx — What the player has and owes (script 231). */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { EconomySimulationState, PlayerState, GameRules } from '../../engine/gameState';
import type { CampaignBundle } from '../../engine/dataLoader';
import { calcLiquidAssets } from '../../engine/economyEngine';
import { getClothesSwitchingRule } from '../../engine/rules';
import {
  calcEmployabilityScore,
  calcEffectiveRobberyChance,
  calcFloppyDurableValue,
  calcMaxDependability,
  calcMaxExperience,
  calcRaiseThreshold
} from '../../engine/statMath';
import { AuthenticButton, CourtyardWindow, Sprite } from './AuthenticWindow';
import { SIERRA_TEXT } from './sierraStyle';

interface AuthenticInventoryModalProps {
  player: PlayerState;
  campaign?: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  economySimulation?: EconomySimulationState;
  onAction?: (action: any) => void;
  onClose: () => void;
  rules?: GameRules;
  onOpenGoals?: () => void;
  onOpenDiploma?: (degreeId: string, degreeName: string) => void;
  onOpenLog?: () => void;
  scrollToSection?: string | null;
}

interface Line {
  text: string;
  isCentered?: boolean;
  isHighlighted?: boolean;
  onClick?: () => void;
}

const CLOTHES = [
  { type: 'casual', label: 'Casual Clothes', weeks: 'casualClothesWeeks' },
  { type: 'dress', label: 'Dress Clothes', weeks: 'dressClothesWeeks' },
  { type: 'business', label: 'Business Suit', weeks: 'businessClothesWeeks' },
] as const;

const GOODS_HEADER = '-----GOODS-----';
const LINE_HEIGHT = 10;

const readable = (id: string) => id.replace(/_/g, ' ');
const quantity = (count: number) => String(count).padStart(3);

/** How many of each thing, in the order they were first bought. */
function countById(items: { id: string; isBroken?: boolean }[]): Map<string, { count: number; isBroken: boolean }> {
  const counts = new Map<string, { count: number; isBroken: boolean }>();
  for (const { id, isBroken = false } of items) {
    const known = counts.get(id);
    counts.set(id, { count: (known?.count ?? 0) + 1, isBroken: isBroken || (known?.isBroken ?? false) });
  }
  return counts;
}

export function AuthenticInventoryModal({
  player,
  campaign,
  turn = 1,
  economicIndex = 0,
  economySimulation,
  onAction,
  onClose,
  rules,
  onOpenGoals,
  onOpenDiploma,
  onOpenLog,
  scrollToSection
}: AuthenticInventoryModalProps) {
  const [showFormulas, setShowFormulas] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const effectiveRules = rules || campaign?.config.gameRules;
  const canSwitchClothes = getClothesSwitchingRule(rules) === 'anywhere';
  const job = campaign?.jobs.find(j => j.id === player.currentJobId);

  const lines = useMemo<Line[]>(() => {
    const { inventory } = player;
    const goods = calcFloppyDurableValue(player);
    const cash = (player.money || 0) + (player.bankSavings || 0);
    const investments = calcLiquidAssets(player, campaign, economicIndex, turn, economySimulation) - cash + (player.loanDebt || 0);
    const netWorth = cash + goods + investments - (player.loanDebt || 0) - (player.rentDebt || 0);
    const header = (text: string): Line => ({ text, isCentered: true });

    const workplace = job && (campaign?.buildings?.find(b => b.id === job.locationId)?.name || job.locationId);
    const result: Line[] = [
      header(player.name),
      ...(job
        ? [{ text: `Works at ${workplace}` }, { text: `As a ${job.title}` }, { text: `Hourly wage: $${player.currentWage ?? job.baseWage}` }]
        : [header('Unemployed')]),
      { text: `Cash: $${player.money}` },
      { text: `Savings: $${player.bankSavings}` },
      { text: `Rent Owed: $${player.rentDebt}` },
      { text: `Loan Balance: $${player.loanDebt}` },
      { text: `Total Goods: $${goods}` },
      { text: `Investment Total: $${investments}` },
      { text: `Net Worth: $${netWorth}` },
      header(GOODS_HEADER),
    ];

    for (const { type, label, weeks } of CLOTHES) {
      const isWorn = inventory.selectedClothes === type;
      if (!(inventory[weeks] > 0) && !isWorn) continue;
      result.push({
        text: isWorn ? `${label} (Worn)` : label,
        isHighlighted: isWorn,
        onClick: canSwitchClothes && !isWorn && onAction ? () => onAction({ type: 'change_clothes', clothes: type }) : undefined,
      });
    }

    const weeksOfFood = (inventory.freshFoodUnits || 0) + (inventory.cannedFoodUnits || 0);
    if (weeksOfFood > 0) result.push({ text: `${quantity(weeksOfFood)} Weeks of Food` });

    for (const [id, { count, isBroken }] of countById(inventory.appliances)) {
      const name = campaign?.items.find(i => i.id === id)?.name || readable(id);
      result.push({ text: `${quantity(count)} ${name}${isBroken ? ' [BROKEN]' : ''}` });
    }
    for (const [id, { count }] of countById((inventory.books ?? []).map(book => ({ id: book })))) {
      result.push({ text: `${quantity(count)} ${campaign?.items.find(i => i.id === id)?.name || readable(id)}` });
    }
    // The original does not list these
    if ((!effectiveRules?.exactSierraRules || effectiveRules.fixSierraBugs) && inventory.lotteryTickets > 0) {
      result.push({ text: `${quantity(inventory.lotteryTickets)} Lottery Tickets` });
    }

    result.push(header('---EDUCATION---'));
    for (const id of player.degrees ?? []) {
      const name = campaign?.education?.find(e => e.id === id)?.name || readable(id);
      result.push({ text: name, onClick: onOpenDiploma ? () => onOpenDiploma(id, name) : undefined });
    }

    result.push(header('--INVESTMENTS--'));
    if (inventory.stocks.tBills > 0) result.push({ text: `${inventory.stocks.tBills} T-Bills` });
    for (const [id, shares] of Object.entries(inventory.stocks.holdings)) {
      if (shares > 0) result.push({ text: `${shares} ${campaign?.stocks?.find(s => s.id === id)?.name || readable(id)}` });
    }
    return result;
  }, [player, job, campaign, economicIndex, economySimulation, turn, canSwitchClothes, effectiveRules, onAction, onOpenDiploma]);

  const goodsLine = lines.findIndex(line => line.text === GOODS_HEADER);
  useEffect(() => {
    if (scrollToSection === 'clothes' && listRef.current) listRef.current.scrollTop = goodsLine * LINE_HEIGHT;
  }, [scrollToSection, goodsLine]);

  useEffect(() => {
    const scroll = (direction: number) => {
      if (listRef.current) listRef.current.scrollTop += direction * LINE_HEIGHT;
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'F6') {
        event.preventDefault();
        onOpenGoals?.();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        scroll(event.key === 'ArrowUp' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onOpenGoals]);

  const smallButton = (testId: string, left: number, title: string, onClick: () => void, label: string) => (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      title={title}
      style={{
        ...SIERRA_TEXT.list, position: 'absolute', left: `${left}px`, top: '108px', height: '9px', padding: '0 3px',
        border: '1px solid #000', background: '#287850', color: '#a0f8e0', cursor: 'pointer', zIndex: 10,
      }}
    >
      {label}
    </button>
  );

  return (
    <CourtyardWindow testId="inventory-modal" onClose={onClose}>
        <Sprite src="status/bg_inventory.png" alt="Inventory Background" left={0} top={0} width={183} height={112} />

        {showFormulas ? (
          <Formulas
            player={player}
            job={job}
            robberyRisk={effectiveRules && campaign?.config?.eventRules ? calcEffectiveRobberyChance(player, effectiveRules, turn, campaign) : 0}
            onOpenLog={onOpenLog && (() => { onClose(); onOpenLog(); })}
          />
        ) : (
          <div
            ref={listRef}
            data-testid="inventory-selector"
            className="sierra-list"
            style={{
              ...SIERRA_TEXT.notice, position: 'absolute', left: '17px', top: '20px', width: '149px', height: `${8 * LINE_HEIGHT}px`,
              lineHeight: `${LINE_HEIGHT}px`, color: '#000', overflowX: 'hidden', overflowY: 'auto',
            }}
          >
            {lines.map(({ text, isCentered, isHighlighted, onClick }, i) => (
              <div
                key={`${i}-${text}`}
                data-testid={`inventory-line-${i}`}
                onClick={onClick}
                style={{
                  height: `${LINE_HEIGHT}px`,
                  whiteSpace: 'pre',
                  textAlign: isCentered ? 'center' : 'left',
                  color: isHighlighted ? '#3850a0' : '#000',
                  cursor: onClick ? 'pointer' : 'default',
                }}
              >
                {text}
              </div>
            ))}
          </div>
        )}

        {onOpenGoals && smallButton('btn-switch-to-goals', 7, 'Goals (F6)', onOpenGoals, 'Goals')}
        {rules?.helpfulUI && smallButton(
          'btn-toggle-formulas', 60, 'Numbers behind the scenes', () => setShowFormulas(!showFormulas), showFormulas ? 'Status' : 'Formulas'
        )}
        <AuthenticButton testId="btn-inventory-done" name="done" left={143} onClick={onClose} label="Done" />
    </CourtyardWindow>
  );
}

interface FormulasProps {
  player: PlayerState;
  job?: CampaignBundle['jobs'][number];
  robberyRisk: number;
  onOpenLog?: () => void;
}

/** Extra help for the editions that offer it. */
function Formulas({ player, job, robberyRisk, onOpenLog }: FormulasProps) {
  const { dependability = 0, experience = 0 } = job?.requirements ?? {};
  const employability = calcEmployabilityScore(
    player.dependability || 0, player.experience || 0, player.degrees?.length || 0, 0, player.social || 0
  );
  const maxDependability = calcMaxDependability(dependability, player.degreeDepBoost || 0, player.depMaxBonus || 0);
  const maxExperience = calcMaxExperience(experience, player.degreeExpBoost || 0, player.xpMaxBonus || 0);
  const raiseAt = job ? calcRaiseThreshold(dependability, player.raisesAtCurrentJob || 0, player.innovationCount || 0) : null;

  return (
    <div
      data-testid="inventory-formulas"
      style={{ ...SIERRA_TEXT.notice, position: 'absolute', left: '17px', top: '20px', width: '149px', height: '84px', color: '#000', overflowY: 'auto' }}
    >
      <div style={{ textAlign: 'center' }}>FORMULA ATTRIBUTES</div>
      <div>Employability: {employability}/100</div>
      <div>Robbery Risk: {(robberyRisk * 100).toFixed(1)}%</div>
      <div>Dependability: {player.dependability}/{maxDependability}</div>
      <div>Experience: {player.experience}/{maxExperience}</div>
      <div>Raise Req: {raiseAt === null ? 'N/A' : `${player.dependability}/${raiseAt}`}</div>
      {onOpenLog && (
        <button
          type="button"
          onClick={onOpenLog}
          data-testid="btn-open-log-from-status"
          style={{ ...SIERRA_TEXT.notice, marginTop: '3px', padding: '1px 4px', border: '1px solid #000', color: '#000', cursor: 'pointer' }}
        >
          Activity Log
        </button>
      )}
    </div>
  );
}
