import { useTranslation } from 'react-i18next';
import type { ControllerAction } from '../../../engine/gameController';
import type { PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle, EducationDef } from '../../../engine/dataLoader';
import { quoteEducationCredit } from '../../../engine/quotes';
import { calcRequiredLessons } from '../../../engine/educationEngine';
import { AuthenticButton, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { SIERRA_TEXT, listStyle } from '../../authentic/sierraStyle';
import { describeRefusal } from './actionRefusal';
import { UNIVERSITY_BOOKS, UNIVERSITY_DIALOGUE, UNIVERSITY_REFUSALS } from './universityData';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';
import { useQuestion } from './useQuestion';

const FOLDER = 'buildings/university';
const BOOKS_ON_PILE = 4;
const BOOK_HEIGHT = 14;

interface AuthenticUniversityProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => any;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
  rules?: GameRules;
}

/** Script 207, views 807, 357 and 707. */
export function AuthenticUniversity({ player, onAction, onClose, campaign, economicIndex, rules }: AuthenticUniversityProps) {
  const { t } = useTranslation();
  const {
    activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer
  } = useAuthenticBuilding({
    isCdrom: campaign.id === '1990_classic_cdrom',
    greetings: UNIVERSITY_DIALOGUE.greetings,
  });
  const { job, clockCel, work } = useAuthenticWork({
    player, campaign, buildingId: 'university', onAction, triggerSpeech, addAnimTimer
  });
  const { ask, handleQuestionKey, renderSpeech } = useQuestion();

  const bookOf = (id: string) => UNIVERSITY_BOOKS[id] ?? 999;
  const courses = (campaign.education ?? [])
    .filter(course => !player.degrees?.includes(course.id))
    .filter(course => (course.prerequisites ?? []).every(id => player.degrees?.includes(id)))
    .sort((a, b) => bookOf(a.id) - bookOf(b.id))
    .slice(0, BOOKS_ON_PILE);

  // A class has 0 lessons right after enrolling, so look for the key, not the number
  const isEnrolledIn = (id: string) => Object.hasOwn(player.enrolledClasses ?? {}, id);
  const credits = player.enrolledCredits ?? 0;
  const enrollmentFee = quoteEducationCredit({ campaign, rules, economicIndex });

  const enroll = async () => {
    const refusal = describeRefusal(await onAction({ type: 'buy_education_credit' }), UNIVERSITY_REFUSALS, t);
    triggerSpeech(refusal ?? UNIVERSITY_DIALOGUE.selectClass);
  };

  const askToEnroll = () => {
    if (courses.length === 0) return;
    if (credits > 0) {
      triggerSpeech(UNIVERSITY_DIALOGUE.selectClass);
      return;
    }
    ask({
      text: UNIVERSITY_DIALOGUE.askToEnroll(enrollmentFee),
      slug: 'enroll',
      onYes: enroll,
      onNo: () => triggerSpeech(UNIVERSITY_DIALOGUE.declined),
    });
  };

  /** A lesson passes in silence, unless something went wrong. */
  const study = async (course: EducationDef) => {
    const result = await onAction({ type: 'study', degreeId: course.id });
    const log = Array.isArray(result) ? result[0] : result;
    const refusal = describeRefusal(result, UNIVERSITY_REFUSALS, t);
    if (refusal) triggerSpeech(refusal);
    else if (log?.key === 'action.education.failedCourse' || log?.key === 'action.education.mistake') {
      triggerSpeech(String(t(log.key, log.params ?? {})), 4000);
    }
  };

  const openBook = async (course: EducationDef) => {
    if (isEnrolledIn(course.id)) {
      study(course);
      return;
    }
    if (credits <= 0) {
      triggerSpeech(UNIVERSITY_DIALOGUE.needToEnroll);
      return;
    }
    const refusal = describeRefusal(await onAction({ type: 'enroll', degreeId: course.id }), UNIVERSITY_REFUSALS, t);
    if (refusal) triggerSpeech(refusal);
  };

  const remainingLessons = (course: EducationDef) =>
    Math.max(0, calcRequiredLessons(player, course, rules) - (player.enrolledClasses?.[course.id] ?? 0));

  useAuthenticKeys(event => {
    if (handleQuestionKey(event)) return;
    const key = event.key.toUpperCase();
    const course = courses[Number(key) - 1] ?? (key === 'S' ? courses.find(c => isEnrolledIn(c.id)) : undefined);
    if (key === 'ESCAPE' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'E') {
      event.preventDefault();
      askToEnroll();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    } else if (course) {
      event.preventDefault();
      openBook(course);
    }
  });

  return (
    <AuthenticWindow testId="authentic-university">
      <Sprite src={`${FOLDER}/bg.png`} left={0} top={0} width={183} height={112} />
      <Sprite
        testId="university-talker"
        src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Registrar"
        left={0}
        top={1}
        width={68}
        height={55}
        zIndex={3}
      />
      {courses.length > 0 && (
        <>
          <span style={{ ...listStyle({ color: '#000000', shadow: '#b8b8b8' }), position: 'absolute', left: '85px', top: '32px' }}>
            {`Enrollment Fee $${enrollmentFee}`}
          </span>
          <Sprite
            testId="university-bookshelf"
            src={`${FOLDER}/pile_${courses.length}.png`}
            left={71}
            top={42 + (BOOKS_ON_PILE - courses.length) * BOOK_HEIGHT}
            width={111}
            height={7 + courses.length * BOOK_HEIGHT}
            zIndex={4}
          />
        </>
      )}
      {courses.map((course, i) => (
        <button
          key={course.id}
          type="button"
          data-testid={`course-book-${course.id}`}
          onClick={() => openBook(course)}
          title={course.name}
          style={{
            position: 'absolute',
            left: '76px',
            top: `${108 - (courses.length - i) * BOOK_HEIGHT}px`,
            width: '86px',
            height: '9px',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            zIndex: 6,
          }}
        >
          {UNIVERSITY_BOOKS[course.id] === undefined
            ? <span style={SIERRA_TEXT.list}>{course.name}</span>
            : <Sprite src={`${FOLDER}/books/book_${UNIVERSITY_BOOKS[course.id]}.png`} alt={course.name} left={0} top={0} width={86} height={9} />}
          {isEnrolledIn(course.id) && (
            <span
              data-testid={`enrolled-badge-${course.id}`}
              style={{ ...SIERRA_TEXT.notice, position: 'absolute', right: '8px', top: 0, color: '#000' }}
            >
              {remainingLessons(course)}
            </span>
          )}
        </button>
      ))}
      <TimeClock cel={clockCel} left={0} top={56} />
      {job && <AuthenticButton testId="btn-university-work" name="work" left={71} onClick={work} label="Work" title="Work shift (W)" />}
      {courses.length > 0 && (
        <AuthenticButton testId="btn-university-enroll" name="enroll" left={105} onClick={askToEnroll} label="Enroll" title="Enroll (E)" />
      )}
      <AuthenticButton testId="btn-university-done" name="done" left={147} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {renderSpeech({ testId: 'university-speech-bubble', speaker: 'left', speech: activeSpeech, onDismiss: clearSpeech })}
    </AuthenticWindow>
  );
}
