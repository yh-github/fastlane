import { useState } from 'react';
import { AuthenticSpeechBubble } from '../../authentic/AuthenticWindow';

export interface Question {
  text: string;
  yes?: string;
  no?: string;
  /** Starts the test ids of the two answers. */
  slug: string;
  onYes: () => void;
  onNo: () => void;
}

interface SpeechProps {
  testId: string;
  speaker: 'left' | 'right';
  speech: string | null;
  onDismiss?: () => void;
}

/** Lets a clerk ask the player something. The question stays up until it is answered. */
export function useQuestion() {
  const [question, setQuestion] = useState<Question | null>(null);

  const answer = (isYes: boolean) => {
    setQuestion(null);
    if (isYes) question?.onYes();
    else question?.onNo();
  };

  /** Answers with Y, N, Enter or Escape, and holds back every other key. Returns whether it did. */
  const handleQuestionKey = (event: KeyboardEvent): boolean => {
    if (!question) return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    const key = event.key.toUpperCase();
    if (key === 'Y' || key === 'ENTER') answer(true);
    else if (key === 'N' || key === 'ESCAPE') answer(false);
    return true;
  };

  /** The bubble with the open question, or else with what the clerk is saying. */
  const renderSpeech = ({ testId, speaker, speech, onDismiss }: SpeechProps) => {
    if (question) {
      return (
        <AuthenticSpeechBubble
          testId={testId}
          speaker={speaker}
          choices={[
            { label: question.yes ?? 'Yes', testId: `btn-${question.slug}-yes`, onClick: () => answer(true) },
            { label: question.no ?? 'No', testId: `btn-${question.slug}-no`, onClick: () => answer(false) },
          ]}
        >
          {question.text}
        </AuthenticSpeechBubble>
      );
    }
    return speech && <AuthenticSpeechBubble testId={testId} speaker={speaker} onClick={onDismiss}>{speech}</AuthenticSpeechBubble>;
  };

  return { ask: setQuestion, handleQuestionKey, renderSpeech };
}
