import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseAuthenticBuildingOptions {
  isCdrom?: boolean;
  greetings?: readonly string[];
  defaultDurationMs?: number;
  greetingDurationMs?: number;
  enableTalker?: boolean;
}

export interface AuthenticBuildingController {
  activeSpeech: string | null;
  talkerCel: number;
  talkerFolder: 'talker_cdrom' | 'talker_floppy';
  triggerSpeech: (text: string, durationMs?: number) => void;
  clearSpeech: () => void;
  addAnimTimer: (fn: () => void, ms: number) => void;
}

/**
 * Shared speech bubble, animated talker cel, and cleanup-safe timer hook
 * for Authentic Sierra building screens.
 */
export function useAuthenticBuilding({
  isCdrom = false,
  greetings,
  defaultDurationMs = 3200,
  greetingDurationMs = 3500,
  enableTalker = true,
}: UseAuthenticBuildingOptions = {}): AuthenticBuildingController {
  const talkerFolder = isCdrom ? 'talker_cdrom' : 'talker_floppy';
  const talkerCelCount = isCdrom ? 11 : 6;

  const [activeSpeech, setActiveSpeech] = useState<string | null>(null);
  const [talkerCel, setTalkerCel] = useState(0);

  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const talkerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearSpeech = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (talkerIntervalRef.current) {
      clearInterval(talkerIntervalRef.current);
      talkerIntervalRef.current = null;
    }
    setActiveSpeech(null);
    setTalkerCel(0);
  }, []);

  const triggerSpeech = useCallback((text: string, durationMs: number = defaultDurationMs) => {
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    if (talkerIntervalRef.current) clearInterval(talkerIntervalRef.current);

    setActiveSpeech(text);
    if (enableTalker) {
      setTalkerCel(1);
      talkerIntervalRef.current = setInterval(() => {
        setTalkerCel(Math.floor(Math.random() * (talkerCelCount - 1)) + 1);
      }, 100);
    }

    speechTimerRef.current = setTimeout(() => {
      setActiveSpeech(null);
      if (enableTalker) setTalkerCel(0);
      if (talkerIntervalRef.current) {
        clearInterval(talkerIntervalRef.current);
        talkerIntervalRef.current = null;
      }
      speechTimerRef.current = null;
    }, durationMs);
  }, [defaultDurationMs, enableTalker, talkerCelCount]);

  const addAnimTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      animTimersRef.current = animTimersRef.current.filter(t => t !== id);
      fn();
    }, ms);
    animTimersRef.current.push(id);
  }, []);

  useEffect(() => {
    if (greetings && greetings.length > 0) {
      const greeting = greetings[Math.floor(Math.random() * greetings.length)];
      triggerSpeech(greeting, greetingDurationMs);
    }
    return () => {
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      if (talkerIntervalRef.current) clearInterval(talkerIntervalRef.current);
      animTimersRef.current.forEach(clearTimeout);
      animTimersRef.current = [];
    };
    // Mount-only greeting & unmount timer cleanup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    activeSpeech,
    talkerCel,
    talkerFolder,
    triggerSpeech,
    clearSpeech,
    addAnimTimer,
  };
}
