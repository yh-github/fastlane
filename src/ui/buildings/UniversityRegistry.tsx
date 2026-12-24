import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { EducationDef, CampaignBundle } from '../../engine/dataLoader';
import type { PlayerState, GameRules } from '../../engine/gameState';
import { isAdvancedStatRules } from '../../engine/rules';
import { quoteEducationCredit } from '../../engine/quotes';
import { calcRequiredLessons, formatDegreeProgress, getPrerequisiteChainDepth } from '../../engine/educationEngine';
import { roundToResolution, formatHours, calcCaffeineBuffer } from '../../engine/statMath';
import type { InteractionProps } from './types';

export interface UniversityRegistryProps extends InteractionProps {
  availableDegrees?: EducationDef[];
  rules?: GameRules;
  campaign: CampaignBundle;
  economicIndex?: number;
  activeTab?: 'available' | 'tree';
  onTabChange?: (tab: 'available' | 'tree') => void;
  compact?: boolean;
  onClerkSpeak?: (msg: string) => void;
}

export function UniversityRegistry({
  player,
  onAction,
  availableDegrees,
  rules,
  campaign,
  economicIndex = 0,
  activeTab,
  onTabChange,
  compact = false,
  onClerkSpeak
}: UniversityRegistryProps) {
  const { t } = useTranslation();
  const [internalTab, setInternalTab] = useState<'available'|'tree'>('available');
  const tab = activeTab ?? internalTab;
  const setTab = onTabChange ?? setInternalTab;
  const [showEnrollConfirm, setShowEnrollConfirm] = useState(false);
  const [actionAlert, setActionAlert] = useState<{ degreeId: string; type: 'mistake' | 'error'; message: string } | null>(null);
  const [mistakeDegreeId, setMistakeDegreeId] = useState<string | null>(null);
  const [helpDegreeId, setHelpDegreeId] = useState<string | null>(null);

  const degreesList: EducationDef[] = availableDegrees || campaign?.education || (campaign as any)?.degrees || [];
  const rootDegrees = degreesList.filter((d: EducationDef) => d.prerequisites.length === 0);

  const tuitionFee = quoteEducationCredit({ campaign, rules, economicIndex });
  const canAffordEnroll = player.money >= tuitionFee;
  const enrolledCredits = player.enrolledCredits ?? 0;
  const modalParent = typeof document !== 'undefined' ? document.querySelector('.building-modal') : null;

  const eligibleDegrees = degreesList
    .filter(deg => deg.prerequisites.every(prereq => (player.degrees || []).includes(prereq)))
    .filter(deg => !(player.degrees || []).includes(deg.id));

  const hasExtraCreditBonus = eligibleDegrees.some(deg => calcRequiredLessons(player, deg, rules) < deg.lessonsRequired);
  const bonusLessonReduction = eligibleDegrees.length > 0 
    ? Math.max(0, ...eligibleDegrees.map(deg => deg.lessonsRequired - calcRequiredLessons(player, deg, rules)))
    : 0;

  return (
    <div className={`interaction-panel ${compact ? 'interaction-panel--compact' : ''}`}>
      {!onTabChange && (
        <div style={{ display: 'flex', gap: '10px', marginBottom: compact ? '8px' : '15px' }}>
          <button onClick={() => setTab('available')} style={{ fontWeight: tab === 'available' ? 'bold' : 'normal', background: tab === 'available' ? '#4aa' : '#333' }}>
            {t('university.tabAvailable', { defaultValue: 'Available Classes' })}
          </button>
          <button onClick={() => setTab('tree')} style={{ fontWeight: tab === 'tree' ? 'bold' : 'normal', background: tab === 'tree' ? '#4aa' : '#333' }}>
            {t('university.tabTree', { defaultValue: 'Class Tree' })}
          </button>
        </div>
      )}

      {tab === 'available' && (
        <>
          {enrolledCredits > 0 && (
            <div 
              data-testid="enrolled-credits-banner"
              style={{
                background: 'rgba(52, 152, 219, 0.15)',
                border: '1px solid #3498db',
                borderRadius: '6px',
                padding: compact ? '4px 8px' : '8px 12px',
                marginBottom: compact ? '6px' : '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: compact ? '0.80rem' : '0.88rem',
                color: '#38bdf8'
              }}
            >
              <span>🎓</span>
              <span>
                {t('university.enrollCreditsBanner', { count: enrolledCredits, defaultValue: `Enrolled Class Credits: ${enrolledCredits}. Select an eligible class below.` })}
              </span>
            </div>
          )}
          {hasExtraCreditBonus && (
            <div style={{ marginBottom: compact ? '4px' : '6px' }}>
              <span 
                data-testid="university-extra-credit-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: '#2ecc71',
                  background: 'rgba(46, 204, 113, 0.15)',
                  border: '1px solid rgba(46, 204, 113, 0.4)',
                  borderRadius: '12px',
                  padding: '1px 8px',
                  fontSize: '11px',
                  fontWeight: 'bold'
                }}
              >
                {t('university.extraCreditBonus', {
                  count: bonusLessonReduction,
                  defaultValue: `★ Extra Credit (-${bonusLessonReduction} ${bonusLessonReduction === 1 ? 'lesson' : 'lessons'})`
                })}
              </span>
            </div>
          )}
          <div 
            className="university-classes-grid"
            style={{ 
              display: 'grid', 
              gridTemplateColumns: compact ? 'repeat(auto-fill, minmax(240px, 1fr))' : 'repeat(auto-fill, minmax(280px, 1fr))', 
              gap: compact ? '6px' : '10px' 
            }}
          >
            {eligibleDegrees.map(deg => {
              const required = calcRequiredLessons(player, deg, rules);
              const isEnrolled = player.enrolledClasses?.[deg.id] !== undefined;
              const lessonsCompleted = player.enrolledClasses?.[deg.id] || 0;
              const isClickableUnenrolled = !isEnrolled && enrolledCredits === 0;

              const handleCardClick = () => {
                if (isClickableUnenrolled) {
                  const msg = t('university.notEnrolled', { defaultValue: 'You are not enrolled in this class.' });
                  onClerkSpeak?.(msg);
                }
              };

              return (
                <div 
                  key={deg.id} 
                  className={`interaction-item university-class-card ${mistakeDegreeId === deg.id ? 'university-class-card--mistake' : ''}`} 
                  data-testid={isClickableUnenrolled ? `unenrolled-class-${deg.id}` : undefined}
                  onClick={handleCardClick}
                  style={{ 
                    margin: 0, 
                    padding: compact ? '8px' : '12px', 
                    border: '1px solid #4aa', 
                    borderRadius: '6px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'space-between',
                    cursor: isClickableUnenrolled ? 'pointer' : 'default',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                    background: isClickableUnenrolled ? 'rgba(255,255,255,0.02)' : undefined
                  }}
                  title={isClickableUnenrolled ? t('university.notEnrolled', { defaultValue: 'You are not enrolled in this class.' }) : undefined}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: compact ? '2px' : '4px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <strong style={{ fontSize: compact ? '0.88rem' : '1rem' }}>{t(`education.${deg.id}`, { defaultValue: deg.name })}</strong>
                        {rules?.usePhysicalMentalConditions && (
                          <button
                            type="button"
                            data-testid={`degree-help-${deg.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHelpDegreeId(deg.id);
                            }}
                            title={t('courseStandards.help', { defaultValue: 'Course Standards & Mistake Info' })}
                            style={{
                              background: 'none',
                              border: '1px solid rgba(255,255,255,0.2)',
                              borderRadius: '50%',
                              width: '16px',
                              height: '16px',
                              padding: 0,
                              color: '#94a3b8',
                              fontSize: '11px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              lineHeight: 1
                            }}
                          >
                            ?
                          </button>
                        )}
                      </div>
                      {isEnrolled && (player.academicStrikes?.[deg.id] || 0) > 0 && (
                        <span 
                          data-testid={`class-strikes-${deg.id}`}
                          style={{ 
                            color: (player.academicStrikes?.[deg.id] || 0) >= 2 ? '#ef4444' : '#f59e0b', 
                            fontSize: '0.78rem', 
                            fontWeight: 'bold' 
                          }}
                          title={t('courseStandards.strikes', {
                            strikes: player.academicStrikes?.[deg.id] || 0,
                            defaultValue: `${player.academicStrikes?.[deg.id] || 0}/3 Academic Strikes (3 strikes fails course)`
                          })}
                        >
                          ⚠️ {player.academicStrikes?.[deg.id]}/3
                        </span>
                      )}
                    </div>
                    
                    {isEnrolled && (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--accent-cyan)', marginBottom: '3px' }}>
                          <span>{rules?.percentageEducation ? t('university.progress', { defaultValue: 'Progress' }) : t('university.lessonsLabel', { defaultValue: 'Lessons' })}:</span>
                          <span style={{ fontWeight: 'bold' }}>
                            {rules?.percentageEducation 
                              ? `${formatDegreeProgress(lessonsCompleted, true)} / 100%` 
                              : `${lessonsCompleted} / ${required}`}
                          </span>
                        </div>
                        {rules?.percentageEducation && (
                          <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, lessonsCompleted)}%`, height: '100%', backgroundColor: '#3498db', transition: 'width 0.3s ease' }} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {(isEnrolled || enrolledCredits > 0) && (
                    <div style={{ marginTop: compact ? '6px' : '10px' }}>
                      {isEnrolled ? (() => {
                        const standardCost = campaign.config.timeRules.studySessionCost;
                        let maxSpend = standardCost;

                        if (rules?.percentageEducation && rules?.proportionalDivisibleActions) {
                          const totalRequiredHours = required * standardCost;
                          const currentProgress = lessonsCompleted;
                          const remainingPct = Math.max(0, 100 - currentProgress);
                          const hoursNeeded = (remainingPct / 100) * totalRequiredHours;
                          if (hoursNeeded < standardCost) {
                            maxSpend = Math.max(0.5, roundToResolution(hoursNeeded, 0.5));
                          }
                        }

                        const hoursToStudy = player.hoursRemaining > 0 ? Math.min(maxSpend, player.hoursRemaining) : maxSpend;
                        const studyRatio = hoursToStudy / standardCost;

                        return (
                          <>
                            <button 
                              id={`study-${deg.id}`}
                              data-testid={`study-${deg.id}`}
                              data-action-target={`study-${deg.id}`}
                              style={{ width: '100%', background: '#3498db', opacity: player.hoursRemaining <= 0 ? 0.6 : 1, cursor: 'pointer' }} 
                              onClick={async () => {
                                const res = await onAction({ type: 'study', degreeId: deg.id });
                                const log = Array.isArray(res) ? res[0] : res;
                                if (log?.key === 'action.education.failedCourse') {
                                  setMistakeDegreeId(deg.id);
                                  setTimeout(() => {
                                    setMistakeDegreeId(prev => (prev === deg.id ? null : prev));
                                  }, 800);
                                  setActionAlert({
                                    degreeId: deg.id,
                                    type: 'mistake',
                                    message: String(t('action.education.failedCourse', { defaultValue: 'Course failed: 3 academic strikes reached. Re-enrollment suspended until next week.', ...(log.params as any) }))
                                  });
                                } else if (log?.key === 'action.education.mistake') {
                                  setMistakeDegreeId(deg.id);
                                  setTimeout(() => {
                                    setMistakeDegreeId(prev => (prev === deg.id ? null : prev));
                                  }, 800);
                                  setActionAlert({
                                    degreeId: deg.id,
                                    type: 'mistake',
                                    message: String(t('action.education.mistake', { defaultValue: 'Study mistake: -10% progress lost and received a strike.', ...(log.params as any) }))
                                  });
                                } else if (log?.key?.startsWith?.('action.error.')) {
                                  setActionAlert({
                                    degreeId: deg.id,
                                    type: 'error',
                                    message: String(t(log.key, { defaultValue: 'Cannot study right now.' }))
                                  });
                                } else {
                                  setActionAlert(null);
                                }
                              }} 
                            >
                              🎓 {rules?.helpfulUI ? t('university.studyBtn', { cost: formatHours(hoursToStudy), defaultValue: `Study (⏳ ${formatHours(hoursToStudy)}h)` }) : t('university.studyBtnBasic', { defaultValue: 'Study' })}
                              {rules?.usePhysicalMentalConditions && rules?.helpfulUI && (() => {
                                const sRules = isAdvancedStatRules(campaign.config.statRules) ? campaign.config.statRules : undefined;
                                const nextStudyAction = (player.studyActionsThisTurn || 0) + 1;
                                const studyOvertimeThresh = sRules?.studyOvertimeThreshold ?? 8;
                                const studyGrindThresh = sRules?.studyGrindThreshold ?? 4;

                                let mCost = sRules?.studyMentalCost ?? sRules?.studyNormalMentalCost ?? 1;
                                let pCost = sRules?.studyNormalPhysicalCost ?? 0;
                                let studyTierLabel = '';

                                let depBonus = 0;
                                const currentJob = campaign.jobs?.find(j => j.id === player.currentJobId);
                                const hasAcademicFreedom = currentJob?.tags?.includes('academic_freedom');

                                if (nextStudyAction >= studyOvertimeThresh) {
                                  mCost = sRules?.studyOvertimeMentalCost ?? 2;
                                  pCost = sRules?.studyOvertimePhysicalCost ?? 1;
                                  studyTierLabel = ' [Hyper]';
                                  if (hasAcademicFreedom) {
                                    depBonus = 2;
                                  }
                                } else if (nextStudyAction >= studyGrindThresh) {
                                  mCost = sRules?.studyGrindMentalCost ?? 2;
                                  pCost = sRules?.studyGrindPhysicalCost ?? 0;
                                  studyTierLabel = ' [Grind]';
                                  if (hasAcademicFreedom) {
                                    depBonus = 1;
                                  }
                                } else if (hasAcademicFreedom) {
                                  depBonus = 1;
                                }

                                const prereqDepth = getPrerequisiteChainDepth(deg.id, campaign.education);
                                mCost += prereqDepth;

                                const scaledMCost = roundToResolution(mCost * studyRatio, 0.5);
                                const scaledPCost = roundToResolution(pCost * studyRatio, 0.5);
                                const scaledDepBonus = roundToResolution(depBonus * studyRatio, 0.5);

                                const caffeineBuffer = calcCaffeineBuffer(player, rules);
                                const curPhys = player.physicalCondition ?? 50;
                                const curMental = player.mentalCondition ?? 50;
                                const effectivePhys = Math.min(player.physicalConditionMax ?? 50, curPhys + caffeineBuffer);
                                const effectiveMental = Math.min(player.mentalConditionMax ?? 50, curMental + caffeineBuffer);

                                const basePhysThreshold = (campaign.config?.statRules as any)?.workMistakePhysicalThreshold ?? 10;
                                const baseMentalThreshold = (campaign.config?.statRules as any)?.workMistakeMentalThreshold ?? 10;
                                const effectiveMentalThreshold = baseMentalThreshold + (2 * prereqDepth);

                                const physChance = (effectivePhys < basePhysThreshold && scaledPCost > 0) 
                                  ? Math.min(100, Math.max(0, (basePhysThreshold - effectivePhys) * 2.5)) 
                                  : 0;
                                const mentalChance = (effectiveMental < effectiveMentalThreshold && scaledMCost > 0) 
                                  ? Math.min(100, Math.max(0, (effectiveMentalThreshold - effectiveMental) * 2.5)) 
                                  : 0;
                                const totalMistakeChance = Math.min(100, physChance + mentalChance);

                                return (
                                  <>
                                    <span style={{ fontSize: '11px', marginInlineStart: '5px' }}>
                                      (-{scaledMCost} 🧠{scaledPCost > 0 ? `, -${scaledPCost} 💪` : ''}{scaledDepBonus > 0 ? `, +${scaledDepBonus} 🤝` : ''}{studyTierLabel})
                                    </span>
                                    {totalMistakeChance > 0 && (
                                      <span style={{ color: '#ffb300', fontSize: '11px', marginInlineStart: '6px', fontWeight: 'bold' }}>
                                        ⚠️ {totalMistakeChance.toFixed(1)}%
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                            </button>
                            {actionAlert?.degreeId === deg.id && (
                              <div 
                                data-testid={`study-alert-${deg.id}`}
                                className={`study-action-alert study-action-alert--${actionAlert.type}`}
                              >
                                <span style={{ fontSize: '1rem' }}>{actionAlert.type === 'mistake' ? '💥' : '⚠️'}</span>
                                <span>{actionAlert.message}</span>
                              </div>
                            )}
                          </>
                        );
                      })() : (() => {
                        const isSuspended = player.turnFlags?.failedClassesThisTurn?.includes(deg.id);
                        if (isSuspended) {
                          return (
                            <button 
                              data-testid={`choose-class-${deg.id}`}
                              disabled={true}
                              style={{ 
                                width: '100%', 
                                background: '#333', 
                                color: '#888', 
                                fontWeight: 'bold',
                                border: '1px solid #555',
                                borderRadius: '4px',
                                padding: compact ? '4px 8px' : '6px 12px',
                                fontSize: compact ? '0.82rem' : '0.90rem',
                                cursor: 'not-allowed' 
                              }} 
                            >
                              ❌ {t('university.classSuspended', { defaultValue: 'Suspended (Retake Next Week)' })}
                            </button>
                          );
                        }
                        return (
                          <button 
                            data-testid={`choose-class-${deg.id}`}
                            data-action-target={`enroll-${deg.id}`}
                            style={{ 
                              width: '100%', 
                              background: 'linear-gradient(180deg, #2ecc71 0%, #27ae60 100%)', 
                              color: '#000', 
                              fontWeight: 'bold',
                              border: '1px solid #2ecc71',
                              borderRadius: '4px',
                              padding: compact ? '4px 8px' : '6px 12px',
                              fontSize: compact ? '0.82rem' : '0.90rem',
                              cursor: 'pointer' 
                            }} 
                            onClick={(e) => {
                              e.stopPropagation();
                              onAction({ type: 'enroll', degreeId: deg.id });
                            }} 
                          >
                            🎓 {t('university.chooseClassBtn', { defaultValue: 'Choose Class' })}
                          </button>
                        );
                      })()}
                    </div>
                  )}
                  </div>
                );
              })}
          </div>
          {degreesList.filter(deg => deg.prerequisites.every(prereq => (player.degrees || []).includes(prereq)) && !(player.degrees || []).includes(deg.id)).length === 0 && (
            <p style={{ fontSize: '12px', fontStyle: 'italic', color: '#888' }}>{t('university.noClasses', { defaultValue: 'No classes available to take right now.' })}</p>
          )}
        </>
      )}

      {tab === 'tree' && (
        <div style={{ marginTop: '10px', padding: '10px', background: '#222', borderRadius: '4px', overflowX: 'auto' }}>
          {rootDegrees.map(root => (
            <ClassTreeNode key={root.id} degreeId={root.id} availableDegrees={degreesList} player={player} />
          ))}
        </div>
      )}

      {/* Dedicated Docked Bottom ENROLL button */}
      {(() => {
        const enrollDockElement = (
          <div 
            className="university-enroll-bottom-dock"
            data-testid="dock-enroll"
            style={{
              position: 'absolute',
              bottom: modalParent ? '0px' : 'calc(-18px * var(--board-scale, 1))',
              left: '50%',
              transform: 'translate(-50%, 50%)',
              zIndex: 60,
              display: 'flex',
              justifyContent: 'center',
              pointerEvents: 'auto'
            }}
          >
            <button
              data-testid="btn-enroll"
              onClick={() => setShowEnrollConfirm(true)}
              disabled={!canAffordEnroll}
              title={t('university.tuition', { fee: tuitionFee, defaultValue: `Tuition: $${tuitionFee}` })}
              style={{
                background: !canAffordEnroll ? '#333' : 'linear-gradient(180deg, #2ecc71 0%, #27ae60 100%)',
                color: !canAffordEnroll ? '#777' : '#000',
                border: !canAffordEnroll ? '2px solid #555' : '2px solid #2ecc71',
                boxShadow: !canAffordEnroll ? 'none' : '0 4px 10px rgba(0,0,0,0.8), 0 0 10px rgba(46,204,113,0.5)',
                padding: '4px 18px',
                borderRadius: '4px',
                fontWeight: 'bold',
                fontSize: '0.92rem',
                letterSpacing: '1px',
                cursor: !canAffordEnroll ? 'not-allowed' : 'pointer',
                textTransform: 'uppercase',
                minWidth: 'auto',
                whiteSpace: 'nowrap'
              }}
            >
              🎓 {t('university.bottomEnrollBtn', { defaultValue: 'ENROLL' })} (${tuitionFee})
            </button>
          </div>
        );

        return modalParent ? createPortal(enrollDockElement, modalParent) : enrollDockElement;
      })()}

      {/* Confirmation Dialog for University Enrollment */}
      {showEnrollConfirm && (() => {
        const confirmDialog = (
          <div 
            data-testid="enroll-confirm-dialog"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(5, 5, 16, 0.95)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
              zIndex: 100,
              borderRadius: '12px',
              textAlign: 'center',
              backdropFilter: 'blur(4px)'
            }}
          >
            <div style={{ fontSize: '2.2rem', marginBottom: '8px' }}>🎓</div>
            <h3 style={{ margin: '0 0 8px', color: 'var(--accent-cyan, #00e5ff)' }}>
              {t('university.enrollConfirmTitle', { defaultValue: 'University Enrollment' })}
            </h3>
            <p style={{ color: '#ccc', fontSize: '0.9rem', marginBottom: '20px', maxWidth: '320px', lineHeight: 1.4 }}>
              {t('university.enrollConfirmMsg', { fee: tuitionFee, defaultValue: `Enroll in university course for $${tuitionFee}? You will receive 1 course credit to choose any eligible class.` })}
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="action-panel__btn"
                data-testid="btn-confirm-enroll"
                onClick={() => {
                  setShowEnrollConfirm(false);
                  onAction({ type: 'buy_education_credit' });
                }}
                disabled={!canAffordEnroll}
                style={{
                  backgroundColor: canAffordEnroll ? '#2ecc71' : '#555',
                  borderColor: canAffordEnroll ? '#27ae60' : '#444',
                  color: canAffordEnroll ? '#000' : '#888',
                  padding: '8px 18px',
                  fontWeight: 'bold',
                  cursor: canAffordEnroll ? 'pointer' : 'not-allowed'
                }}
              >
                {t('university.confirmEnroll', { fee: tuitionFee, defaultValue: `Enroll ($${tuitionFee})` })}
              </button>
              <button
                className="action-panel__btn"
                data-testid="btn-cancel-enroll"
                onClick={() => setShowEnrollConfirm(false)}
                style={{
                  padding: '8px 18px'
                }}
              >
                {t('settings.cancel', { defaultValue: 'Cancel' })}
              </button>
            </div>
          </div>
        );

        return modalParent ? createPortal(confirmDialog, modalParent) : confirmDialog;
      })()}

      {/* Course Info & Academic Standards Help Modal */}
      {helpDegreeId && (() => {
        const targetDeg = degreesList.find(d => d.id === helpDegreeId);
        if (!targetDeg) return null;
        const prereqDepth = getPrerequisiteChainDepth(targetDeg.id, campaign.education);
        const baseMentalThreshold = (campaign.config?.statRules as any)?.workMistakeMentalThreshold ?? 10;
        const effectiveThreshold = baseMentalThreshold + (2 * prereqDepth);
        const currentStrikes = player.academicStrikes?.[targetDeg.id] || 0;

        const helpModal = (
          <div
            data-testid="academic-standards-modal"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(5, 5, 16, 0.95)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
              zIndex: 100,
              borderRadius: '12px',
              textAlign: 'start',
              backdropFilter: 'blur(4px)'
            }}
          >
            <div style={{ maxWidth: '380px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ margin: 0, color: 'var(--accent-cyan, #00e5ff)', fontSize: '1.1rem' }}>
                  📚 {t(`education.${targetDeg.id}`, { defaultValue: targetDeg.name })} ({t('courseStandards.tier', { tier: prereqDepth, defaultValue: `Tier ${prereqDepth}` })})
                </h3>
                <button
                  type="button"
                  onClick={() => setHelpDegreeId(null)}
                  style={{ background: 'none', border: 'none', color: '#888', fontSize: '1.2rem', cursor: 'pointer', padding: '0 4px' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ fontSize: '0.85rem', color: '#ddd', lineHeight: 1.45, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px 12px', borderRadius: '6px' }}>
                  <div style={{ fontWeight: 'bold', color: '#38bdf8', marginBottom: '3px' }}>
                    {t('courseStandards.rigorTitle', { defaultValue: '🧠 Cognitive Rigor' })}
                  </div>
                  <div>
                    {t('courseStandards.rigorBefore', { defaultValue: 'Mistakes trigger below' })}{' '}
                    <strong>{t('courseStandards.rigorMental', { mental: effectiveThreshold, defaultValue: `${effectiveThreshold} Mental` })}</strong>{' '}
                    {t('courseStandards.rigorBase', {
                      base: baseMentalThreshold, tier: 2 * prereqDepth, defaultValue: `(Base ${baseMentalThreshold} + ${2 * prereqDepth} Tier difficulty).`
                    })}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '4px' }}>
                    {t('courseStandards.coffee', { defaultValue: '☕ Coffee & espresso provide an acute buffer against cognitive mistakes.' })}
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px 12px', borderRadius: '6px' }}>
                  <div style={{ fontWeight: 'bold', color: '#f59e0b', marginBottom: '3px' }}>
                    {t('courseStandards.standardsTitle', { strikes: currentStrikes, defaultValue: `⚠️ Academic Standards (${currentStrikes}/3 Strikes)` })}
                  </div>
                  <div>
                    {t('courseStandards.mistakeCost', { defaultValue: 'Each study mistake loses 10% progress (floored at 0%) and adds 1 Strike.' })}
                  </div>
                  <div style={{ fontSize: '0.80rem', color: '#ef4444', marginTop: '5px' }}>
                    {t('courseStandards.failure', { defaultValue: '3 Strikes results in course failure: progress is wiped, tuition is forfeit, and re-enrollment is suspended until next week.' })}
                  </div>
                </div>
              </div>

              <button
                className="action-panel__btn"
                type="button"
                data-testid="btn-close-academic-help"
                onClick={() => setHelpDegreeId(null)}
                style={{ width: '100%', marginTop: '16px', padding: '8px 0', fontWeight: 'bold', cursor: 'pointer' }}
              >
                {t('common.close', { defaultValue: 'Close' })}
              </button>
            </div>
          </div>
        );

        return modalParent ? createPortal(helpModal, modalParent) : helpModal;
      })()}
    </div>
  );
}

function ClassTreeNode({ degreeId, availableDegrees, player, depth = 0 }: { degreeId: string, availableDegrees: EducationDef[], player: PlayerState, depth?: number }) {
  const { t } = useTranslation();
  const degree = availableDegrees.find(d => d.id === degreeId);
  if (!degree) return null;

  const children = availableDegrees.filter(d => d.prerequisites.includes(degreeId));
  const isCompleted = player.degrees.includes(degreeId);
  const isEnrolled = player.enrolledClasses?.[degreeId] !== undefined;
  const canTake = degree.prerequisites.every(p => player.degrees.includes(p));

  let statusColor = '#666';
  let statusText = t('courseStandards.locked', { defaultValue: 'Locked' });
  let bgColor = '#333';
  if (isCompleted) { statusColor = '#2ecc71'; statusText = t('courseStandards.completed', { defaultValue: 'Completed ✓' }); bgColor = 'rgba(46, 204, 113, 0.1)'; }
  else if (isEnrolled) { statusColor = '#f39c12'; statusText = t('courseStandards.enrolled', { defaultValue: 'Enrolled' }); bgColor = 'rgba(243, 156, 18, 0.1)'; }
  else if (canTake) { statusColor = '#3498db'; statusText = t('courseStandards.available', { defaultValue: 'Available' }); bgColor = 'rgba(52, 152, 219, 0.1)'; }

  return (
    <div style={{ marginInlineStart: depth > 0 ? '20px' : '0', position: 'relative', marginTop: '10px' }}>
      <div style={{ 
        padding: '8px 12px', 
        border: `1px solid ${statusColor}`, 
        borderRadius: '6px',
        display: 'inline-block',
        backgroundColor: bgColor,
        boxShadow: `0 0 5px ${bgColor}`
      }}>
        <strong>{t(`education.${degree.id}`, { defaultValue: degree.name })}</strong>
        <span style={{ fontSize: '11px', color: statusColor, marginInlineStart: '10px', fontWeight: 'bold' }}>{statusText}</span>
      </div>
      
      {children.length > 0 && (
        <div style={{ 
          borderInlineStart: `2px solid #555`, 
          marginInlineStart: '20px', 
          paddingTop: '5px',
          paddingBottom: '5px' 
        }}>
          {children.map(child => (
            <div key={child.id} style={{ position: 'relative' }}>
              <div style={{
                position: 'absolute',
                insetInlineStart: '0',
                top: '25px',
                width: '15px',
                height: '2px',
                backgroundColor: '#555'
              }} />
              <div style={{ marginInlineStart: '15px' }}>
                <ClassTreeNode degreeId={child.id} availableDegrees={availableDegrees} player={player} depth={depth + 1} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
