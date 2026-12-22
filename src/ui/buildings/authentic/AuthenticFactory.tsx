import React, { useState, useEffect, useRef } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { FACTORY_DIALOGUE } from './factoryData';
import { useAuthenticBuilding } from './useAuthenticBuilding';

interface AuthenticFactoryProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => void;
  onClose: () => void;
  campaign: CampaignBundle;
  rules?: GameRules;
}

export const AuthenticFactory: React.FC<AuthenticFactoryProps> = ({
  player,
  onAction,
  onClose,
  campaign,
  rules: _rules,
}) => {
  const isCdrom = campaign.id === '1990_classic_cdrom';
  const basePath = '/assets/authentic/buildings/factory';

  const {
    activeSpeech,
    talkerCel,
    talkerFolder,
    triggerSpeech,
    addAnimTimer,
  } = useAuthenticBuilding({
    isCdrom,
    greetings: FACTORY_DIALOGUE.welcomeGreetings,
    defaultDurationMs: 3200,
    greetingDurationMs: 3500,
  });
  const [isPunchingCard, setIsPunchingCard] = useState<boolean>(false);
  const [punchCel, setPunchCel] = useState<number>(0);

  const playerJobHere = player.currentJobId
    ? campaign.jobs.find(j => j.id === player.currentJobId && j.locationId === 'factory')
    : null;

  const handleWorkShift = () => {
    if (!playerJobHere) return;

    if ((player.hoursRemaining ?? 0) <= 0) {
      triggerSpeech('You do not have enough time left to work today.', 2800);
      return;
    }

    setIsPunchingCard(true);
    setPunchCel(0);

    addAnimTimer(() => setPunchCel(1), 120);
    addAnimTimer(() => setPunchCel(2), 240);
    addAnimTimer(() => setPunchCel(3), 360);
    addAnimTimer(() => {
      // Keep punch card resting on the desk after working
      setPunchCel(3);
      onAction({ type: 'work', jobId: playerJobHere.id });
      triggerSpeech('A hard, honest day of industrial labor finished!', 3000);
    }, 550);
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      if (key === 'ESCAPE' || key === 'D') {
        e.preventDefault();
        if (key === 'ESCAPE') {
          e.stopImmediatePropagation();
        }
        onClose();
      } else if (key === 'W' && playerJobHere) {
        e.preventDefault();
        handleWorkShift();
      }
    };
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  return (
    <div
      data-testid="authentic-factory"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        imageRendering: 'pixelated',
        userSelect: 'none',
        overflow: 'visible',
        backgroundColor: '#000000',
      }}
    >
      <div
        style={{
          width: '183px',
          height: '112px',
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%) scale(calc(var(--board-scale, 1) * 3.75))',
          transformOrigin: 'center center',
          imageRendering: 'pixelated',
        }}
      >
        {/* Background (view.705) */}
      <img
        src={`${basePath}/bg.png`}
        alt="Factory Backdrop"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '183px',
          height: '112px',
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Talker (view.355 at x=18, y=40) */}
      <img
        data-testid="factory-talker"
        src={`${basePath}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Foreman"
        style={{
          position: 'absolute',
          left: '18px',
          top: '40px',
          width: '68px',
          height: '55px',
          display: 'block',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Speech Bubble on right with pointer tail pointing to foreman's face */}
      {activeSpeech && (
        <div
          data-testid="factory-speech-bubble"
          style={{
            position: 'absolute',
            left: '71px',
            top: '6px',
            width: '106px',
            minHeight: '26px',
            backgroundColor: '#ffffea',
            border: '1px solid #000',
            borderRadius: '2px',
            padding: '2px 4px',
            boxSizing: 'border-box',
            fontFamily: 'monospace, "Courier New"',
            fontSize: '5px',
            lineHeight: '7.5px',
            color: '#000',
            zIndex: 10,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          <div
            data-testid="speech-tail-left"
            style={{
              position: 'absolute',
              left: '-7px',
              top: '12px',
              width: 0,
              height: 0,
              borderTop: '3.5px solid transparent',
              borderBottom: '3.5px solid transparent',
              borderRight: '7px solid #000',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: '1.5px',
                top: '-2.5px',
                width: 0,
                height: 0,
                borderTop: '2.5px solid transparent',
                borderBottom: '2.5px solid transparent',
                borderRight: '5.5px solid #ffffea',
              }}
            />
          </div>
          {activeSpeech}
        </div>
      )}

      {/* Work & Done Action Buttons (view.250 at nsTop: 108 sticking 3px out of 112px window) */}
      {playerJobHere && (
        <img
          data-testid="btn-factory-work"
          src={`${basePath}/buttons/work.png`}
          alt="Work"
          onClick={handleWorkShift}
          style={{
            position: 'absolute',
            left: '75px',
            top: '108px',
            width: '30px',
            height: '7px',
            cursor: 'pointer',
            zIndex: 10,
          }}
          title="Work shift (W)"
        />
      )}

      <img
        data-testid="btn-factory-done"
        src={`${basePath}/buttons/done.png`}
        alt="Done"
        onClick={onClose}
        style={{
          position: 'absolute',
          left: '143px',
          top: '108px',
          width: '30px',
          height: '7px',
          cursor: 'pointer',
          zIndex: 10,
        }}
        title="Done / Exit (Esc / D)"
      />

      {/* Time Clock Punch Card Animation */}
      {isPunchingCard && (
        <img
          data-testid="punch-card-anim"
          src={`/assets/authentic/punch_card/punch_${punchCel}.png`}
          alt="Punching Card"
          style={{
            position: 'absolute',
            left: '96px',
            top: '40px',
            width: '68px',
            height: '55px',
            zIndex: 20,
            pointerEvents: 'none',
          }}
        />
      )}
      </div>
    </div>
  );
};
