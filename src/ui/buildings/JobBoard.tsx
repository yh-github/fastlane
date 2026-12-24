import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { JobDef, BuildingDef, CampaignBundle } from '../../engine/dataLoader';
import { isAdvancedVersion, isAdvancedStatRules } from '../../engine/rules';
import { quoteWage } from '../../engine/quotes';
import { calcEmployabilityScore, calcAdvancedJobEmployabilityScore, calcEffectiveJobRequirements, getJobCareerTier, getJobCareerCap, formatHours } from '../../engine/statMath';
import { formatDegreeName } from '../../engine/jobEngine';
import type { InteractionProps } from './types';

/**
 * JobBoard — Shown at the Employment Office.
 * Lists ALL jobs across the game for applying, grouped by building.
 */
export function JobBoard({ player, onAction, availableJobs, buildings, economicIndex = 0, campaign, rules }: InteractionProps & { availableJobs: JobDef[], buildings: BuildingDef[], economicIndex?: number, campaign: CampaignBundle, rules?: import('../../engine/gameState').GameRules }) {
  const { t } = useTranslation();
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);

  const isAdvanced = isAdvancedVersion(rules) || Boolean(rules?.usePhysicalMentalConditions);
  const enableProbation = rules?.locationProbation ?? isAdvanced;
  const useConditions = Boolean(rules?.usePhysicalMentalConditions);
  const useSkills = Boolean(rules?.useSkills);

  // Group jobs by locationId
  const locations = Array.from(new Set(availableJobs.map(j => j.locationId)));

  if (!selectedLocation) {
    return (
      <div className="interaction-panel">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          {locations.map(loc => {
            const isFiredThisTurn = enableProbation && (player.turnFlags?.firedLocationsThisTurn?.includes(loc) ?? false);
            const locMistakes = player.mistakesByLocation?.[loc] || 0;
            const locInnovations = player.innovationsByLocation?.[loc] || 0;

            return (
              <div 
                key={loc} 
                className="interaction-item interaction-item--clickable" 
                style={{ 
                  margin: 0, 
                  padding: '8px 10px', 
                  border: isFiredThisTurn ? '1px solid #ff4d4d' : '1px solid #444', 
                  borderRadius: '6px', 
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  minHeight: '44px'
                }} 
                onClick={() => setSelectedLocation(loc)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                  <strong style={{ color: isFiredThisTurn ? '#ff6b6b' : 'var(--accent-cyan)', fontSize: '0.88rem' }}>
                    {t(`building.${loc}`, { defaultValue: buildings.find(b => b.id === loc)?.name || loc })}
                  </strong>
                  {isFiredThisTurn && (
                    <span style={{ fontSize: '10px', background: 'rgba(255, 77, 77, 0.2)', color: '#ff6b6b', border: '1px solid #ff4d4d', padding: '1px 4px', borderRadius: '4px', fontWeight: 'bold' }}>
                      {t('jobBoard.probationBadge')}
                    </span>
                  )}
                </div>
                {(locInnovations > 0 || locMistakes > 0) && (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '11px', marginTop: '3px' }}>
                    {locInnovations > 0 && (
                      <span style={{ color: '#00e5ff' }}>💡 {t('jobBoard.innovationsBadge', { count: locInnovations, bonus: locInnovations * 5, defaultValue: `${locInnovations} Innovations (+${locInnovations * 5})` })}</span>
                    )}
                    {locMistakes > 0 && (
                      <span style={{ color: '#ffb300' }}>⚠️ {t('jobBoard.mistakesBadge', { count: locMistakes })}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const jobsAtLocation = availableJobs
    .filter(j => j.locationId === selectedLocation)
    .sort((a, b) => {
      if (a.baseWage !== b.baseWage) return a.baseWage - b.baseWage;
      if (a.requirements.experience !== b.requirements.experience) return a.requirements.experience - b.requirements.experience;
      if (a.requirements.dependability !== b.requirements.dependability) return a.requirements.dependability - b.requirements.dependability;
      return a.id.localeCompare(b.id);
    });

  const isSelectedFired = enableProbation && (player.turnFlags?.firedLocationsThisTurn?.includes(selectedLocation) ?? false);
  const selectedLocMistakes = player.mistakesByLocation?.[selectedLocation] || 0;
  const selectedLocInnovations = player.innovationsByLocation?.[selectedLocation] || 0;
  const selectedLocInitiatives = player.initiativesByLocation?.[selectedLocation] || 0;
  const locationScore = calcEmployabilityScore(player.dependability || 0, player.experience || 0, player.degrees?.length || 0, selectedLocMistakes, player.social || 0, isSelectedFired);

  return (
    <div className="interaction-panel">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '6px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button 
            onClick={() => setSelectedLocation(null)} 
            style={{ 
              padding: '3px 8px', 
              fontSize: '12px', 
              background: 'rgba(255,255,255,0.08)', 
              color: '#fff', 
              border: '1px solid rgba(255,255,255,0.2)', 
              borderRadius: '4px', 
              cursor: 'pointer' 
            }}
          >
            ← {t('jobBoard.back')}
          </button>
          <strong style={{ color: 'var(--accent-cyan)', fontSize: '0.92rem' }}>
            {t(`building.${selectedLocation}`, { defaultValue: buildings.find(b => b.id === selectedLocation)?.name || selectedLocation })}
          </strong>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '11px' }}>
          {isSelectedFired && (
            <span style={{ background: 'rgba(255, 77, 77, 0.2)', color: '#ff6b6b', border: '1px solid #ff4d4d', padding: '1px 5px', borderRadius: '4px', fontWeight: 'bold' }}>
              🚫 {t('jobBoard.probationBadge')}
            </span>
          )}
          {selectedLocInnovations > 0 && (
            <span style={{ color: '#00e5ff', background: 'rgba(0,229,255,0.1)', padding: '1px 5px', borderRadius: '4px', border: '1px solid #00e5ff' }}>
              💡 {t('jobBoard.innovationsBadge', { count: selectedLocInnovations, bonus: selectedLocInnovations * 5, defaultValue: `${selectedLocInnovations} Innovations (+${selectedLocInnovations * 5})` })}
            </span>
          )}
          {selectedLocInitiatives > 0 && (
            <span style={{ color: '#f59e0b', background: 'rgba(245,158,11,0.1)', padding: '1px 5px', borderRadius: '4px', border: '1px solid #f59e0b' }}>
              🌟 {t('jobBoard.initiativesBadge', { count: selectedLocInitiatives, bonus: selectedLocInitiatives * 5, defaultValue: `${selectedLocInitiatives} Merits (+${selectedLocInitiatives * 5}%)` })}
            </span>
          )}
          {selectedLocMistakes > 0 && (
            <span style={{ color: '#ffb300', background: 'rgba(255,179,0,0.1)', padding: '1px 5px', borderRadius: '4px', border: '1px solid #ffb300' }}>
              ⚠️ {t('jobBoard.mistakesBadge', { count: selectedLocMistakes, penalty: selectedLocMistakes * 5, defaultValue: `${selectedLocMistakes} Demerits (-${selectedLocMistakes * 5}%)` })}
            </span>
          )}
          {isAdvanced && (player.noOpeningBonus || 0) > 0 && (
            <span style={{ color: '#10b981', background: 'rgba(16,185,129,0.1)', padding: '1px 5px', borderRadius: '4px', border: '1px solid #10b981' }}>
              🍀 {t('jobBoard.noOpeningBonusBadge', { bonus: player.noOpeningBonus, defaultValue: `Persistence Bonus (+${player.noOpeningBonus}%)` })}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
        {jobsAtLocation.map(job => {
          const isCurrentJob = player.currentJobId === job.id;
          const isTechnical = useSkills && job.tags?.includes('technical');
          const isMiddleMgmt = useSkills && job.tags?.includes('middle_management');
          const isExecMgmt = useSkills && job.tags?.includes('executive_management');
          const isManagement = isMiddleMgmt || isExecMgmt;
          const isFrontline = job.tags?.includes('frontline_service');

          const decoupleSkills = Boolean(rules?.wageScaledEmployability);
          const techSkill = isTechnical ? (player.skillTech || 0) : 0;
          const mgmtSkill = isManagement ? (player.skillMgmt || 0) : 0;
          const effectiveExp = (player.experience || 0) + (decoupleSkills ? 0 : (techSkill + mgmtSkill));
          const effectiveDep = (player.dependability || 0) + (decoupleSkills ? 0 : (techSkill + mgmtSkill));
          const effReqs = calcEffectiveJobRequirements(job, player, isAdvanced, campaign);
          const reqMgmt = isExecMgmt ? Math.floor(job.requirements.experience / 10) : 0;
          const missingMgmt = isExecMgmt && ((player.skillMgmt || 0) < reqMgmt - 0.001);
          const reqTech = (job.requirements as any)?.techSkill ?? (job.requirements as any)?.skillTech;
          const missingTech = isTechnical && reqTech !== undefined && ((player.skillTech || 0) < reqTech - 0.001);
          const missingExp = effectiveExp < effReqs.reqExp;
          const missingDep = effectiveDep < effReqs.reqDep;
          const missingDegrees = job.requirements.degrees.filter(d => !player.degrees.includes(d));
          const isLookFit = useConditions && job.tags?.includes('look_fit');
          const missingPhysical = isLookFit && ((player.physicalCondition ?? 50) < 30);
          const isHeavyPhysical = useConditions && job.tags?.includes('heavy_physical');
          const heavyMinPhys = isAdvancedStatRules(campaign.config.statRules) ? campaign.config.statRules.heavyPhysicalMinRequirement : 21;
          const missingHeavyPhys = isHeavyPhysical && ((player.physicalCondition ?? 50) < heavyMinPhys);
          const hasMissingReqs = missingExp || missingDep || missingDegrees.length > 0 || missingMgmt || missingTech || missingPhysical || missingHeavyPhys;
          const offeredWage = quoteWage(job, { campaign, rules, economicIndex });
          const isAlwaysHiring = job.tags?.includes('always_hiring') || job.tags?.includes('auto_accept');
          const appCost = campaign.config.timeRules.jobApplicationCost;
          const curMental = player.mentalCondition ?? 50;
          const mentalMistakeChance = useConditions && curMental < 10 ? Math.round((10 - curMental) * 2.5 * 10) / 10 : 0;
          
          const reqUniform = job.requirements.uniform;
          const reqScore = reqUniform === 'business' ? 3 : (reqUniform === 'dress' ? 2 : 1);
          const playerClothes = player.inventory?.selectedClothes || 'none';
          const hasSelected = (playerClothes === 'business' && (player.inventory?.businessClothesWeeks || 0) > 0)
            || (playerClothes === 'dress' && (player.inventory?.dressClothesWeeks || 0) > 0)
            || (playerClothes === 'casual' && (player.inventory?.casualClothesWeeks || 0) > 0);
          const effectiveClothes = hasSelected ? playerClothes : 'none';
          const clothesScore = effectiveClothes === 'business' ? 3 : (effectiveClothes === 'dress' ? 2 : (effectiveClothes === 'casual' ? 1 : 0));
          const attireModifier = clothesScore < reqScore ? -5 : (clothesScore > reqScore ? 5 : 0);

          const baseJobScore = isAlwaysHiring ? (hasMissingReqs ? 0 : 100) : (isAdvanced
            ? calcAdvancedJobEmployabilityScore({
                dependability: player.dependability || 0,
                experience: player.experience || 0,
                degreesCount: player.degrees?.length || 0,
                jobReqDep: effReqs.reqDep,
                jobReqExp: effReqs.reqExp,
                innovationsAtLocation: selectedLocInnovations,
                initiativesAtLocation: selectedLocInitiatives,
                mistakesAtLocation: selectedLocMistakes,
                social: player.social || 0,
                economicIndex: economicIndex,
                isProbation: isSelectedFired,
                isFrontline,
                skillTech: player.skillTech || 0,
                isTechnical,
                skillMgmt: player.skillMgmt || 0,
                isManagement,
                physicalCondition: player.physicalCondition ?? 50,
                isLookFit,
                attireModifier,
                jobBaseWage: job.baseWage,
                minCampaignWage: campaign.minBaseWage,
                maxCampaignWage: campaign.maxBaseWage,
                jobTags: job.tags,
                rules,
                statRules: campaign.config.statRules
              })
            : locationScore);
          const jobScore = isAdvanced && !isAlwaysHiring && (player.noOpeningBonus || 0) > 0
            ? Math.min(99, baseJobScore + (player.noOpeningBonus || 0))
            : baseJobScore;
          
          return (
            <div key={job.id} className="interaction-item" style={{ margin: 0, padding: '12px', border: '1px solid #444', borderRadius: '6px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '6px' }}>
                  <strong>{t(`job.${job.id}`, { defaultValue: job.title })}</strong>
                  <span style={{ color: '#2ecc71', fontWeight: 'bold' }}>{t('jobBoard.wage', { wage: offeredWage, defaultValue: `$${offeredWage}/hr` })}</span>
                </div>
                {rules?.helpfulUI && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#888', marginBottom: '6px' }}>
                    <span>
                      {t('jobBoard.base')}: {t('jobBoard.wage', { wage: job.baseWage, defaultValue: `$${job.baseWage}/hr` })}
                      {rules?.tieredCareerGoal && (
                        <span
                          style={{ marginLeft: '6px', color: '#93c5fd', fontWeight: 'bold' }}
                          title={t('jobBoard.careerCapTooltip', {
                            defaultValue: 'Maximum Career Goal points achievable in this job tier',
                          })}
                        >
                          · 💼 {t('jobBoard.careerTier', {
                            tier: getJobCareerTier(job, availableJobs),
                            max: getJobCareerCap(job, availableJobs, campaign?.config?.statRules),
                            defaultValue: `T${getJobCareerTier(job, availableJobs)} (Max ${getJobCareerCap(job, availableJobs, campaign?.config?.statRules)})`
                          })}
                        </span>
                      )}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                      <span style={{ color: isAlwaysHiring ? (hasMissingReqs ? '#e74c3c' : '#2ecc71') : (jobScore >= 70 ? '#2ecc71' : (jobScore >= 45 ? '#00e5ff' : '#f39c12')), fontWeight: 'bold' }}>
                        {isAlwaysHiring 
                          ? (hasMissingReqs ? '🎯 0%' : (rules?.showJobTags ? `🎯 100% (${t('jobBoard.alwaysHiring', { defaultValue: 'Always Hiring' })})` : '🎯 100%')) 
                          : `🎯 ${jobScore}%`}
                      </span>
                      {isAdvanced && !isAlwaysHiring && attireModifier !== 0 && (
                        <span 
                          style={{ 
                            fontSize: '10px', 
                            color: attireModifier > 0 ? '#2ecc71' : '#f87171', 
                            marginInlineStart: '5px',
                            background: attireModifier > 0 ? 'rgba(46, 204, 113, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            padding: '1px 4px',
                            borderRadius: '3px',
                            border: `1px solid ${attireModifier > 0 ? '#2ecc71' : '#ef4444'}`
                          }}
                        >
                          {attireModifier > 0 ? '+5% 👔 Overdressed' : '-5% ⚠️ Underdressed'}
                        </span>
                      )}
                    </span>
                  </div>
                )}
                {rules?.showJobTags && rules?.helpfulUI && job.tags && job.tags.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                    {job.tags.map(tg => (
                      <span key={tg} style={{ fontSize: '10px', background: 'rgba(255,255,255,0.08)', color: '#bbb', padding: '1px 5px', borderRadius: '3px' }}>
                        {t(`tag.${tg}`, { defaultValue: tg })}
                      </span>
                    ))}
                  </div>
                )}
                {rules?.helpfulUI && (
                  <>
                    <div style={{ fontSize: '12px', marginTop: '5px' }}>
                      <span style={{ color: missingExp ? '#e74c3c' : '#2ecc71' }}>
                        👌 {t('jobBoard.exp')}: {effReqs.reqExp}
                        {effReqs.meritDiscount > 0 && <span style={{ fontSize: '10px', color: '#10b981', marginInlineStart: '2px' }}>(-{effReqs.meritDiscount} 🌟)</span>}
                        {effReqs.demeritPenaltyExp > 0 && <span style={{ fontSize: '10px', color: '#f87171', marginInlineStart: '2px' }}>(+{effReqs.demeritPenaltyExp} ⚠️)</span>}
                      </span> | 
                      <span style={{ color: missingDep ? '#e74c3c' : '#2ecc71', marginInlineStart: '5px' }}>
                        🤝 {t('jobBoard.dep')}: {effReqs.reqDep}
                        {effReqs.meritDiscount > 0 && <span style={{ fontSize: '10px', color: '#10b981', marginInlineStart: '2px' }}>(-{effReqs.meritDiscount} 🌟)</span>}
                        {effReqs.demeritPenaltyDep > 0 && <span style={{ fontSize: '10px', color: '#f87171', marginInlineStart: '2px' }}>(+{effReqs.demeritPenaltyDep} ⚠️)</span>}
                      </span>
                      {isExecMgmt && (
                        <span style={{ color: missingMgmt ? '#e74c3c' : '#2ecc71', marginInlineStart: '5px' }}>
                          | 👔 {t('dashboard.skillMgmt', { defaultValue: 'Leadership' })}: {reqMgmt}.00
                        </span>
                      )}
                      {isTechnical && reqTech !== undefined && (
                        <span style={{ color: missingTech ? '#e74c3c' : '#2ecc71', marginInlineStart: '5px' }}>
                          | 🔧 {t('dashboard.skillTech', { defaultValue: 'Tech' })}: {reqTech.toFixed(2)}
                        </span>
                      )}
                      {isHeavyPhysical && (
                        <span style={{ color: missingHeavyPhys ? '#e74c3c' : '#2ecc71', marginInlineStart: '5px' }}>
                          | 💪 {t('stats.physical', { defaultValue: 'Physical' })}: {heavyMinPhys}
                        </span>
                      )}
                      {job.requirements.degrees.length > 0 && (
                        <span style={{ marginInlineStart: '5px' }}>
                          | 🎓 {t('jobBoard.degrees')}:{' '}
                          {job.requirements.degrees.map((d, dIdx) => {
                            const isOwned = player.degrees?.includes(d);
                            const isStudying = !isOwned && player.enrolledClasses?.[d] !== undefined;
                            const color = isOwned ? '#2ecc71' : isStudying ? '#f59e0b' : '#e74c3c';
                            const icon = isOwned ? '✓' : isStudying ? '⏳' : '✗';
                            const defaultDegreeName = campaign?.education?.find(ed => ed.id === d)?.name || formatDegreeName(d);
                            const degreeName = t(`education.${d}`, { defaultValue: defaultDegreeName });
                            const statusTitle = isOwned
                              ? t('jobBoard.degreeCompleted', { defaultValue: 'Completed' })
                              : isStudying
                              ? t('jobBoard.degreeStudying', { defaultValue: 'Studying' })
                              : t('jobBoard.degreeMissing', { defaultValue: 'Missing' });

                            return (
                              <span key={d}>
                                {dIdx > 0 && <span style={{ color: '#888' }}>, </span>}
                                <span
                                  data-testid={`job-${job.id}-degree-${d}`}
                                  style={{
                                    color,
                                    fontWeight: isOwned ? 'normal' : 'bold'
                                  }}
                                  title={`${degreeName} (${statusTitle})`}
                                >
                                  {icon} {degreeName}
                                </span>
                              </span>
                            );
                          })}
                        </span>
                      )}
                    </div>
                    {hasMissingReqs && (
                      <div style={{ fontSize: '11px', color: '#e74c3c', fontStyle: 'italic', marginTop: '2px' }}>
                        {t('jobBoard.missingReq')}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div style={{ marginTop: '10px' }}>
                {isCurrentJob ? (
                  (!rules?.helpfulUI || offeredWage > player.currentWage) ? (
                    <button data-action-target={`apply-${job.id}`} onClick={() => onAction({ type: 'apply', jobId: job.id })}>
                      {!rules?.helpfulUI ? (
                        t('jobBoard.askRaiseBasic', { defaultValue: 'Ask for a Raise' })
                      ) : isAdvanced ? (
                        <>
                          {t('jobBoard.askRaiseAdvanced', { wage: offeredWage, cost: formatHours(appCost), defaultValue: `Ask for Raise to $${offeredWage}/hr (${formatHours(appCost)}h, -1 🧠)` })}
                          {mentalMistakeChance > 0 && (
                            <span
                              data-testid="interview-mistake-risk"
                              style={{
                                fontSize: '11px',
                                color: '#f87171',
                                fontWeight: 'bold',
                                marginInlineStart: '6px',
                                background: 'rgba(239, 68, 68, 0.2)',
                                padding: '1px 4px',
                                borderRadius: '3px',
                                border: '1px solid #ef4444'
                              }}
                            >
                              ⚠️ {mentalMistakeChance.toFixed(1)}%
                            </span>
                          )}
                        </>
                      ) : (
                        t('jobBoard.askRaise', { wage: offeredWage, cost: formatHours(appCost) })
                      )}
                    </button>
                  ) : (
                    <span style={{ color: '#4caf50', fontWeight: 'bold', display: 'block', textAlign: 'center', padding: '6px' }}>✓ {t('jobBoard.currentJob', { wage: player.currentWage })}</span>
                  )
                ) : (
                  <button data-action-target={`apply-${job.id}`} onClick={() => onAction({ type: 'apply', jobId: job.id })}>
                    {!rules?.helpfulUI ? (
                      `💼 ${t('jobBoard.applyBasic', { defaultValue: 'Apply' })}`
                    ) : isAdvanced ? (
                      <>
                        💼 {t('jobBoard.applyAdvanced', { cost: formatHours(appCost), defaultValue: `Apply (${formatHours(appCost)}h, -1 🧠)` })}
                        {mentalMistakeChance > 0 && (
                          <span
                            data-testid="interview-mistake-risk"
                            style={{
                              fontSize: '11px',
                              color: '#f87171',
                              fontWeight: 'bold',
                              marginInlineStart: '6px',
                              background: 'rgba(239, 68, 68, 0.2)',
                              padding: '1px 4px',
                              borderRadius: '3px',
                              border: '1px solid #ef4444'
                            }}
                          >
                            ⚠️ {mentalMistakeChance.toFixed(1)}%
                          </span>
                        )}
                      </>
                    ) : (
                      `💼 ${t('jobBoard.apply', { cost: formatHours(appCost) })}`
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

import { WorkShiftCards } from './work/WorkShiftCards';

/**
 * WorkStation — Shown at workplace buildings where the player is employed.
 * Allows the player to work a shift via the WorkShiftCards card GUI.
 */
export function WorkStation({ player, onAction, job, campaign, onClose, rules, busyLocations, layoutMode, modalRef, selectedMode, onSelectMode }: InteractionProps & { job: JobDef, campaign?: CampaignBundle, onClose?: () => void, rules?: import('../../engine/gameState').GameRules, busyLocations?: Record<string, boolean>, layoutMode?: 'flanking' | 'grid' | 'popup', modalRef?: React.RefObject<HTMLDivElement | null>, selectedMode?: import('../../engine/jobEngine').WorkMode, onSelectMode?: (mode: import('../../engine/jobEngine').WorkMode) => void }) {
  return (
    <WorkShiftCards
      player={player}
      job={job}
      campaign={campaign}
      rules={rules}
      busyLocations={busyLocations}
      onAction={onAction}
      onClose={onClose}
      layoutMode={layoutMode}
      modalRef={modalRef}
      selectedMode={selectedMode}
      onSelectMode={onSelectMode}
    />
  );
}
