import React from 'react';
import { useTypewriter } from './hooks/useTypewriter';

export interface SpeechBubbleProps {
  message: string;
  /** Types the message letter by letter instead of showing it at once. */
  isTyped?: boolean;
}

const TypedText = ({ message }: { message: string }) => <>{useTypewriter(message)}</>;

export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ message, isTyped = false }) => {
  if (!message) return null;

  return (
    <div className="speech-bubble">
      <div className="speech-bubble-text">{isTyped ? <TypedText message={message} /> : message}</div>
      <div className="speech-bubble-tail" />
    </div>
  );
};
