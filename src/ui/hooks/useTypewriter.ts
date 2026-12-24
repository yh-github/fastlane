import { useEffect, useState } from 'react';

const MS_PER_CHARACTER = 30;

/**
 * Reveals a message letter by letter. Progress follows the clock rather than the
 * number of ticks, so a busy device skips letters instead of falling behind.
 */
export function useTypewriter(message: string): string {
  const [typed, setTyped] = useState({ message: '', length: 0 });

  useEffect(() => {
    const startedAt = Date.now();
    const interval = setInterval(() => {
      const length = Math.min(message.length, Math.floor((Date.now() - startedAt) / MS_PER_CHARACTER));
      setTyped({ message, length });
      if (length >= message.length) clearInterval(interval);
    }, MS_PER_CHARACTER);
    return () => clearInterval(interval);
  }, [message]);

  // Until the effect for a new message has run, nothing of it is typed yet
  return typed.message === message ? message.slice(0, typed.length) : '';
}
