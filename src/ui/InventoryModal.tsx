import { useEffect, useRef, useState } from 'react';
import { type EconomySimulationState, type PlayerState, calcCurioScaledLifestyle, LIFESTYLE_CURIO_MAX_COUNT } from '../engine/gameState';
import type { CampaignBundle } from '../engine/dataLoader';
import { ensurePlayerCurios, getCurioDef } from '../engine/curioCatalog';
import { useTranslation } from 'react-i18next';
import {
  calcEmployabilityScore,
  calcEffectiveRobberyChance,
  calcMaxDependability,
  calcMaxExperience,
  calcRaiseThreshold
} from '../engine/statMath';
import { getClothesSwitchingRule } from '../engine/rules';
import { translateEngineText } from '../locales/engineText';
import { AuthenticInventoryModal } from './authentic/AuthenticInventoryModal';
import { scopedTranslate } from './scopedTranslate';

interface InventoryModalProps {
  player: PlayerState;
  campaign?: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  economySimulation?: EconomySimulationState;
  onAction?: (payload: any) => void;
  onClose: () => void;
  rules?: import('../hooks/useDisplaySettings').ViewRules;
  onOpenGoals?: () => void;
  onOpenDiploma?: (degreeId: string, degreeName: string) => void;
  onOpenLog?: () => void;
  scrollToSection?: string | null;
}

export function InventoryModal({ player, campaign, turn, economicIndex, economySimulation, onAction, onClose, rules, onOpenGoals, onOpenDiploma, onOpenLog, scrollToSection }: InventoryModalProps) {
  if (rules?.guiStyle === 'authentic') {
    return (
      <AuthenticInventoryModal
        player={player}
        campaign={campaign}
        turn={turn}
        economicIndex={economicIndex}
        economySimulation={economySimulation}
        onAction={onAction}
        onClose={onClose}
        rules={rules}
        onOpenGoals={onOpenGoals}
        onOpenDiploma={onOpenDiploma}
        onOpenLog={onOpenLog}
        scrollToSection={scrollToSection}
      />
    );
  }

  return (
    <ModernInventoryModal
      player={player}
      campaign={campaign}
      turn={turn}
      onAction={onAction}
      onClose={onClose}
      rules={rules}
      onOpenGoals={onOpenGoals}
      onOpenDiploma={onOpenDiploma}
      onOpenLog={onOpenLog}
      scrollToSection={scrollToSection}
    />
  );
}

function ModernInventoryModal({ player, campaign, turn, onAction, onClose, rules, onOpenLog, scrollToSection }: InventoryModalProps) {
  const { t } = useTranslation();
  const { inventory } = player;

  const clothesRef = useRef<HTMLDivElement>(null);
  const curiosRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [highlightClothes, setHighlightClothes] = useState(false);
  const [highlightCurios, setHighlightCurios] = useState(false);

  useEffect(() => {
    if (scrollToSection === 'clothes' && clothesRef.current) {
      clothesRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      setHighlightClothes(true);
      const timer = setTimeout(() => setHighlightClothes(false), 2200);
      return () => clearTimeout(timer);
    }
    if (scrollToSection === 'curios' && curiosRef.current) {
      curiosRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      setHighlightCurios(true);
      const timer = setTimeout(() => setHighlightCurios(false), 2200);
      return () => clearTimeout(timer);
    }
  }, [scrollToSection]);

  const currentJob = campaign?.jobs.find(j => j.id === player.currentJobId);
  const currentHousing = campaign?.housing.find(h => h.id === player.currentHousingId);
  const totalStocks = Object.values(inventory.stocks.holdings).reduce((a, b) => a + b, 0);

  const formatItemName = (id: string) => campaign?.items.find(i => i.id === id)?.name || id.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const employabilityScore = calcEmployabilityScore(player.dependability || 0, player.experience || 0, player.degrees?.length || 0, 0, player.social || 0);
  const effectiveRules = rules || campaign?.config.gameRules;
  const robberyRisk = (effectiveRules && campaign) ? (calcEffectiveRobberyChance(player, effectiveRules, turn ?? 1, campaign) * 100).toFixed(1) : '0.0';
  const jobReqDep = currentJob ? currentJob.requirements.dependability : 0;
  const jobReqExp = currentJob ? currentJob.requirements.experience : 0;
  const maxDep = calcMaxDependability(jobReqDep, player.degreeDepBoost || 0, player.depMaxBonus || 0);
  const maxExp = calcMaxExperience(jobReqExp, player.degreeExpBoost || 0, player.xpMaxBonus || 0);
  const raiseThreshold = currentJob ? calcRaiseThreshold(jobReqDep, player.raisesAtCurrentJob || 0, player.innovationCount || 0) : null;

  const isCurved = rules?.authenticCurvedPaths !== false;
  const say = scopedTranslate(t, 'statusModal');
  const innovations = player.innovationCount || 0;
  const nextRentWeek = Math.max(turn || 1, player.rentPaidUntilWeek - 1);
  const describeSpace = (space: number) => t('common.spaceUnits', { space, defaultValue: `${space} space` });
  const describeJob = () => {
    if (!currentJob) return say('unemployed', 'Unemployed');
    const jobTitle = t(`job.${currentJob.id}`, { defaultValue: currentJob.title });
    const place = t(`building.${currentJob.locationId}`, { defaultValue: currentJob.locationId });
    return say('jobLine', `${jobTitle} at ${place} ($${player.currentWage}/hr)`, { jobTitle, place, wage: player.currentWage });
  };

  return (
    <div
      className={`building-modal ${isCurved ? 'building-modal--curved' : 'building-modal--schematic'}`}
      style={{ zIndex: 75, display: 'flex', flexDirection: 'column' }}
      data-testid="inventory-modal"
    >
      <button 
        className="building-modal__close"
        onClick={onClose}
        aria-label={t('common.close', { defaultValue: 'Close' })}
        data-testid="status-modal-close"
      >
        &times;
      </button>

      <div className="building-modal__header">
        <div className="building-modal__face">📊</div>
        <div className="building-modal__title-group">
          <h2>{t('statusModal.title', 'Your Status')}</h2>
        </div>
      </div>

      <div 
        className="building-modal__content building-modal-content"
        ref={contentRef}
      >

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{say('overview', 'Overview')}</h3>
          <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
            <li><strong>{say('job', 'Job:')}</strong> {describeJob()}{innovations > 0 ? ` | 💡 ${innovations === 1
              ? say('oneInnovation', '1 Innovation')
              : say('innovationCount', `${innovations} Innovations`, { amount: innovations })}` : ''}</li>
            <li><strong>{say('finances', 'Finances:')}</strong> {say(
              'financesLine',
              `Cash: $${player.money} | Savings: $${player.bankSavings} | T-Bills: ${inventory.stocks.tBills} | Stocks: ${totalStocks} shares`,
              { cash: player.money, savings: player.bankSavings, tBills: inventory.stocks.tBills, shares: totalStocks }
            )}</li>
            <li><strong>{say('debt', 'Debt:')}</strong> {say(
              'debtLine', `Loans: $${player.loanDebt} | Rent Arrears: $${player.rentDebt}`, { loans: player.loanDebt, rent: player.rentDebt }
            )}</li>
            <li><strong>{say('housing', 'Housing:')}</strong> {currentHousing
              ? t(`housing.${currentHousing.id}`, { defaultValue: currentHousing.name })
              : say('homeless', 'Homeless')} | {say(
              'rentLine', `Rent Paid Until Week ${player.rentPaidUntilWeek} (Next due: Week ${nextRentWeek})`, { paid: player.rentPaidUntilWeek, next: nextRentWeek }
            )}</li>
            {rules?.trackMess && <li><strong>{say('mess', 'Mess Level:')}</strong> {player.mess || 0} / 20</li>}
          </ul>
        </div>

        {rules?.helpfulUI && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('statusModal.attributesTitle', 'Formula Attributes & Caps')}</h3>
            <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
              <li><strong>{t('statusModal.employabilityScore', 'Employability Score (Hiring Roll Threshold):')}</strong> {employabilityScore} / 100</li>
              <li>
                <strong>{t('statusModal.robberyRisk', 'Home Robbery Risk:')}</strong> {robberyRisk}%
                <div style={{ fontSize: '11px', color: '#bbb', marginTop: '2px', paddingInlineStart: '8px' }}>
                  {(() => {
                    const isProtectedHousing = player.currentHousingId === 'security' || player.currentHousingId === 'security_apartments' || player.currentHousingId === 'penthouse';
                    if (isProtectedHousing) {
                      return say('robberyProtected', '🛡️ 0.0% (Protected by Security Housing)');
                    }
                    const willyStartWeek = campaign?.config?.eventRules?.willyRobberyStartWeek ?? 4;
                    const isInactive = (turn || 1) < willyStartWeek;
                    const inactivityNote = isInactive
                      ? ` ${say('robberyInactive', `[Inactive until Week ${willyStartWeek}, currently 0.0%]`, { week: willyStartWeek })}`
                      : '';

                    if (rules?.useHomeTimeRobbery) {
                      const history = [...(player.homeTimeHistory || []), player.homeTimeThisTurn || 0];
                      const meanHome = history.length > 0 ? (history.reduce((a, b) => a + b, 0) / history.length) : 0;
                      const theoretical = (1 / (11 + meanHome)) * 100;
                      const values = { hours: meanHome.toFixed(1), percent: theoretical.toFixed(1) };
                      return say('robberyByHomeTime', `📐 Formula: 1 / (11 + ${values.hours}h avg home time) = ${values.percent}%`, values) + inactivityNote;
                    } else {
                      const relax = player.relaxation || 0;
                      const theoretical = (1 / (relax + 1)) * 100;
                      const values = { relaxation: relax, percent: theoretical.toFixed(1) };
                      return say('robberyByRelaxation', `📐 Formula: 1 / (Relaxation [${relax}] + 1) = ${values.percent}%`, values) + inactivityNote;
                    }
                  })()}
                </div>
              </li>
              <li><strong>{t('statusModal.dependabilityCap', 'Dependability Cap:')}</strong> {player.dependability} / {maxDep} {say('currentAndCap', '(Current / Max Cap)')}</li>
              <li><strong>{t('statusModal.experienceCap', 'Experience Cap:')}</strong> {player.experience} / {maxExp} {say('currentAndCap', '(Current / Max Cap)')}</li>
              <li><strong>{t('statusModal.nextRaiseReq', 'Dependability for Next Raise:')}</strong> {raiseThreshold !== null ? `${player.dependability} / ${raiseThreshold}` : t('statusModal.notEmployed', 'N/A (Unemployed)')}</li>
              {(player.innovationCount || 0) > 0 && (
                <li><strong>{t('statusModal.innovations', 'Workplace Innovations:')}</strong> 💡 {player.innovationCount}</li>
              )}
            </ul>
          </div>
        )}

        {(player.turnFlags.freeNewspaper || player.turnFlags.readNewspaper) && player.newspaperHeadline && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{say('headline', 'Newspaper Headline')}</h3>
            <p style={{ margin: 0, fontStyle: 'italic', paddingInlineStart: '20px' }}>
              {t(player.newspaperHeadline.key, player.newspaperHeadline.params as any) as string}
            </p>
          </div>
        )}

        {player.turnEvents && player.turnEvents.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{say('notices', 'Notices (This Turn)')}</h3>
            <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
              {player.turnEvents.map((evt, i) => (
                <li key={i}>{t(evt.key, evt.params as any) as string}</li>
              ))}
            </ul>
          </div>
        )}

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('statusModal.education', 'Education')}</h3>
          <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
            <li>{t('statusModal.degrees', 'Degrees')}: {player.degrees.length > 0 ? player.degrees.map(d => t(`education.${d}`, { defaultValue: d.replaceAll('_', ' ') })).join(', ') : t('statusModal.none', 'None')}</li>
            <li>{t('statusModal.enrolled', 'Currently Enrolled')}: {
              (() => {
                const activeEnrolled = Object.keys(player.enrolledClasses || {})
                  .filter(d => !d.endsWith('_req') && !player.degrees.includes(d));
                return activeEnrolled.length > 0
                  ? activeEnrolled.map(d => t(`education.${d}`, { defaultValue: d.replaceAll('_', ' ') })).join(', ')
                  : t('statusModal.none', 'None');
              })()
            }</li>
          </ul>
        </div>

        {(() => {
          const showCannedFood = (inventory.cannedFoodUnits || 0) > 0 ||
            (campaign?.hasCannedFood ?? ((campaign?.items || []).some(item => item.subcategory === 'canned')));
          const showFastFood = !!rules?.helpfulUI;

          return (
            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('inventoryModal.food', 'Food')}</h3>
              <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
                <li>{t('inventoryModal.freshFood', 'Fresh Food')}: {inventory.freshFoodUnits || 0} {t('inventoryModal.units', 'units')}</li>
                {showCannedFood && (
                  <li>{t('inventoryModal.cannedFood', 'Canned Food')}: {inventory.cannedFoodUnits || 0} {t('inventoryModal.units', 'units')}</li>
                )}
                {showFastFood && (
                  <li>{t('inventoryModal.fastFood', 'Fast Food')}: {(inventory.fastFoodItems || []).length} {t('inventoryModal.meals', 'meals')}</li>
                )}
              </ul>
            </div>
          );
        })()}

        <div 
          ref={clothesRef}
          id="status-section-clothes"
          data-testid="status-section-clothes"
          className={highlightClothes ? 'status-section--highlighted' : ''}
          style={{ marginBottom: '20px', borderRadius: '8px', padding: highlightClothes ? '8px' : '0', transition: 'all 0.3s ease' }}
        >
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('inventoryModal.clothes', 'Clothes')}</h3>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ marginInlineEnd: '10px' }}>{t('inventoryModal.wearing', 'Wearing:')}</label>
            {(() => {
              const clothesRule = getClothesSwitchingRule(rules);
              const wornLabel = inventory.selectedClothes && inventory.selectedClothes !== 'none'
                ? t(`inventoryModal.${inventory.selectedClothes}`, { defaultValue: inventory.selectedClothes.charAt(0).toUpperCase() + inventory.selectedClothes.slice(1) })
                : t('inventoryModal.none', 'None');

              if (clothesRule === 'anywhere') {
                return (
                  <select 
                    value={inventory.selectedClothes || 'none'} 
                    onChange={(e) => onAction && onAction({ type: 'change_clothes', clothes: e.target.value })}
                    style={{ padding: '4px' }}
                  >
                    <option value="none">{t('inventoryModal.none', 'None')}</option>
                    <option value="casual" disabled={inventory.casualClothesWeeks <= 0}>{t('inventoryModal.casual', 'Casual')}</option>
                    <option value="dress" disabled={inventory.dressClothesWeeks <= 0}>{t('inventoryModal.dress', 'Dress')}</option>
                    <option value="business" disabled={inventory.businessClothesWeeks <= 0}>{t('inventoryModal.business', 'Business')}</option>
                  </select>
                );
              }

              let hintText = '';
              if (clothesRule === 'autoBest') {
                hintText = t('inventoryModal.autoEquipped', { defaultValue: 'Auto-equipped' });
              } else if (clothesRule === 'homeOrStore') {
                hintText = t('inventoryModal.changeHomeOrStore', { defaultValue: 'Change at Home or Clothing Stores' });
              } else if (clothesRule === 'homeOnly') {
                hintText = t('inventoryModal.changeHomeOnly', { defaultValue: 'Change at Home only' });
              }

              return (
                <span style={{ fontWeight: 'bold' }}>
                  {wornLabel}
                  {hintText && (
                    <span style={{ fontSize: '11px', color: '#aaa', marginInlineStart: '8px', fontWeight: 'normal' }}>
                      ({hintText})
                    </span>
                  )}
                </span>
              );
            })()}
          </div>
          <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
            <li>{t('inventoryModal.casualClothes', 'Casual Clothes')}: {inventory.casualClothesWeeks > 0 ? t('inventoryModal.weeksLeft', `${inventory.casualClothesWeeks} weeks left`, { count: inventory.casualClothesWeeks }) : t('inventoryModal.none')}</li>
            <li>{t('inventoryModal.dressClothes', 'Dress Clothes')}: {inventory.dressClothesWeeks > 0 ? t('inventoryModal.weeksLeft', `${inventory.dressClothesWeeks} weeks left`, { count: inventory.dressClothesWeeks }) : t('inventoryModal.none')}</li>
            <li>{t('inventoryModal.businessSuit', 'Business Suit')}: {inventory.businessClothesWeeks > 0 ? t('inventoryModal.weeksLeft', `${inventory.businessClothesWeeks} weeks left`, { count: inventory.businessClothesWeeks }) : t('inventoryModal.none')}</li>
          </ul>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('inventoryModal.appliances', 'Appliances')}</h3>
          {inventory.appliances.length > 0 ? (
            <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
              {inventory.appliances.map((a, i) => (
                <li key={`${a.id}-${i}`} style={{ marginBottom: rules?.showItemImages ? '10px' : '0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {rules?.showItemImages && (
                      <img 
                        src={`/assets/raw_images/${a.id}.png`} 
                        alt={a.id} 
                        style={{ 
                          width: '32px', 
                          height: '32px', 
                          objectFit: 'contain', 
                          backgroundColor: '#000', 
                          borderRadius: '4px',
                          filter: a.isBroken ? 'grayscale(80%) sepia(40%) hue-rotate(-50deg)' : 'none'
                        }}
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    )}
                    <span style={{ color: a.isBroken ? '#fca5a5' : 'inherit' }}>
                      {t(`item.${a.id}`, { defaultValue: formatItemName(a.id) })}
                    </span>
                    {a.isBroken ? (
                      <span 
                        data-testid={`appliance-status-broken-${a.id}`}
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 'bold',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          marginInlineStart: '6px'
                        }}
                      >
                        ⚠️ {t('inventoryModal.broken', 'BROKEN')}
                      </span>
                    ) : (
                      rules?.helpfulUI ? (
                        <span style={{
                          fontSize: '11px',
                          color: a.condition === 'new' ? '#86efac' : '#94a3b8',
                          marginInlineStart: '6px'
                        }}>
                          ({a.condition === 'new' ? t('inventoryModal.new', 'Brand New') : t('inventoryModal.used', 'Used')})
                        </span>
                      ) : null
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p style={{ margin: 0, fontStyle: 'italic', color: '#888' }}>{t('inventoryModal.none')}</p>}
        </div>

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('inventoryModal.books', 'Books')}</h3>
          {inventory.books.length > 0 ? (
            <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
              {inventory.books.map((b, i) => (
                <li key={`${b}-${i}`} style={{ marginBottom: rules?.showItemImages ? '10px' : '0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {rules?.showItemImages && (
                      <img 
                        src={`/assets/raw_images/${b}.png`} 
                        alt={b} 
                        style={{ width: '32px', height: '32px', objectFit: 'contain', backgroundColor: '#000', borderRadius: '4px' }}
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    )}
                    <span>{t(`item.${b}`, { defaultValue: formatItemName(b) })}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p style={{ margin: 0, fontStyle: 'italic', color: '#888' }}>{t('inventoryModal.none')}</p>}
        </div>

        {((inventory.knickKnacks || 0) > 0 || (inventory.uninspectedKnickKnacks || 0) > 0 || (inventory.spareParts || 0) > 0 || scrollToSection === 'curios') && (() => {
          const curiosOnDisplay = inventory.knickKnacks || 0;
          const uninspectedCount = inventory.uninspectedKnickKnacks || 0;
          const sparePartsCount = inventory.spareParts || 0;
          const curioDisplayList = curiosOnDisplay > 0
            ? ensurePlayerCurios(
                { inventory: { curios: [...(inventory.curios || [])], knickKnacks: curiosOnDisplay } },
                turn ?? 1
              )
            : [];
          const curioLifestyle = calcCurioScaledLifestyle(curiosOnDisplay, campaign);
          const showCurioLifestyle = Boolean(rules?.usePhysicalMentalConditions && curiosOnDisplay > 0);

          return (
            <div
              ref={curiosRef}
              id="status-section-curios"
              data-testid="status-section-curios"
              className={highlightCurios ? 'status-section--highlighted' : ''}
              style={{ marginBottom: '20px', borderRadius: '8px', padding: highlightCurios ? '8px' : '0', transition: 'all 0.3s ease' }}
            >
              <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>
                {t('inventoryModal.curiosAndParts', 'Curios & Spare Parts')}
                {showCurioLifestyle && (
                  <span style={{ fontSize: '0.78rem', color: '#fef08a', fontWeight: 'normal', marginInlineStart: '8px' }}>
                    {say('curioLifestyle', `(+${curioLifestyle} Lifestyle, up to ${LIFESTYLE_CURIO_MAX_COUNT})`, { lifestyle: curioLifestyle, max: LIFESTYLE_CURIO_MAX_COUNT })}
                  </span>
                )}
              </h3>

              {curioDisplayList.length === 0 && uninspectedCount === 0 && sparePartsCount === 0 ? (
                <p style={{ margin: 0, fontStyle: 'italic', color: '#888' }}>
                  {t('inventoryModal.noCurios', 'None — find curios by rummaging at the Pawn Shop.')}
                </p>
              ) : (
                <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
                  {curioDisplayList.length > 0 && (
                    <li style={{ marginBottom: '6px' }}>
                      🏺 {t('inventoryModal.curios', 'Curios on Display')}: {curiosOnDisplay} ({describeSpace(curiosOnDisplay * 2)})
                      <ul style={{ marginTop: '4px', paddingInlineStart: '16px', listStyle: 'none' }}>
                        {curioDisplayList.map((c: any) => {
                          const def = getCurioDef(c.catalogId);
                          const icon = c.icon || def.icon || '🏺';
                          const flavor = c.flavorText || def.description;
                          return (
                            <li
                              key={c.id}
                              data-testid={`status-curio-item-${c.id}`}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '8px',
                                padding: '4px 0',
                                borderBottom: '1px solid rgba(255,255,255,0.06)'
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div>
                                  <span style={{ marginInlineEnd: '6px' }}>{icon}</span>
                                  <strong>{translateEngineText(t, c.name)}</strong>
                                  {c.acquiredWeek && (
                                    <span style={{ fontSize: '11px', color: '#94a3b8', marginInlineStart: '6px' }}>
                                      ({say('week', `Wk ${c.acquiredWeek}`, { week: c.acquiredWeek })})
                                    </span>
                                  )}
                                </div>
                                {flavor && (
                                  <div style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                                    {translateEngineText(t, flavor)}
                                  </div>
                                )}
                              </div>
                              {onAction && (
                                <button
                                  type="button"
                                  data-testid={`btn-status-discard-curio-${c.id}`}
                                  onClick={() => onAction({ type: 'discard_inventory_item', itemType: 'knick_knacks', curioId: c.id })}
                                  title={t('homeRelax.discardCurioTitle', { defaultValue: 'Discard this curio (frees 2 space)' })}
                                  style={{
                                    flexShrink: 0,
                                    background: 'rgba(239, 68, 68, 0.15)',
                                    border: '1px solid rgba(239, 68, 68, 0.4)',
                                    borderRadius: '4px',
                                    color: '#fca5a5',
                                    fontSize: '11px',
                                    padding: '2px 6px',
                                    cursor: 'pointer'
                                  }}
                                >
                                  🗑️ {t('homeRelax.discard', { defaultValue: 'Discard' })}
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  )}
                  {uninspectedCount > 0 && (
                    <li data-testid="status-curio-uninspected" style={{ marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span>
                          📦 {t('inventoryModal.uninspectedCurios', 'Uninspected Curios (Pending Weekend Appraisal)')}: {uninspectedCount} ({describeSpace(uninspectedCount * 2)})
                        </span>
                        {onAction && (
                          <button
                            type="button"
                            data-testid="btn-status-discard-uninspected-curio"
                            onClick={() => onAction({ type: 'discard_inventory_item', itemType: 'knick_knacks', count: 1 })}
                            title={t('homeRelax.discardCurioTitle', { defaultValue: 'Discard 1 uninspected curio (frees 2 space)' })}
                            style={{
                              flexShrink: 0,
                              background: 'rgba(239, 68, 68, 0.15)',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              borderRadius: '4px',
                              color: '#fca5a5',
                              fontSize: '11px',
                              padding: '2px 6px',
                              cursor: 'pointer'
                            }}
                          >
                            🗑️ {t('homeRelax.discard', { defaultValue: 'Discard' })}
                          </button>
                        )}
                      </div>
                    </li>
                  )}
                  {sparePartsCount > 0 && (
                    <li>⚙️ {t('inventoryModal.spareParts', 'Spare Parts (+30% DIY Repair)')}: {sparePartsCount} ({describeSpace(sparePartsCount * 2)})</li>
                  )}
                </ul>
              )}
            </div>
          );
        })()}

        <div>
          <h3 style={{ color: '#f39c12', marginBottom: '5px' }}>{t('inventoryModal.entertainment', 'Entertainment')}</h3>
          <ul style={{ margin: 0, paddingInlineStart: '20px' }}>
            <li>{t('inventoryModal.baseballTickets', 'Baseball Tickets')}: {inventory.tickets?.baseball || 0}</li>
            <li>{t('inventoryModal.theatreTickets', 'Theatre Tickets')}: {inventory.tickets?.theatre || 0}</li>
            <li>{t('inventoryModal.concertTickets', 'Concert Tickets')}: {inventory.tickets?.concert || 0}</li>
            <li>{t('inventoryModal.lotteryTickets', 'Lottery Tickets')}: {inventory.lotteryTickets || 0}</li>
          </ul>
        </div>

        {onOpenLog && (
          <div style={{ marginTop: '20px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <button
              onClick={() => {
                onClose();
                onOpenLog();
              }}
              style={{
                width: '100%',
                padding: '8px 12px',
                background: 'rgba(0, 229, 255, 0.15)',
                border: '1px solid var(--accent-cyan, #00e5ff)',
                color: '#fff',
                borderRadius: '6px',
                fontWeight: 'bold',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
              data-testid="btn-open-log-from-status"
            >
              📜 {t('gameLog.title', { defaultValue: 'Activity Log' })}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
