import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { SpeechBubble } from './SpeechBubble';

const MESSAGE = 'You are not enrolled in this class.';

const bubbleText = () => document.querySelector('.speech-bubble-text')?.textContent;

describe('SpeechBubble', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows the whole message at once by default', () => {
    render(<SpeechBubble message={MESSAGE} />);
    expect(bubbleText()).toBe(MESSAGE);
  });

  it('types the message letter by letter when asked to', () => {
    render(<SpeechBubble message={MESSAGE} isTyped />);
    expect(bubbleText()).toBe('');
    act(() => { vi.advanceTimersByTime(300); });
    expect(bubbleText()).toBe(MESSAGE.slice(0, 10));
    act(() => { vi.advanceTimersByTime(30 * MESSAGE.length); });
    expect(bubbleText()).toBe(MESSAGE);
  });

  it('catches up when the device was too busy to run the timer', () => {
    render(<SpeechBubble message={MESSAGE} isTyped />);
    // The clock moves on, but only a single tick gets to run
    vi.setSystemTime(Date.now() + 30 * MESSAGE.length);
    act(() => { vi.advanceTimersByTime(30); });
    expect(bubbleText()).toBe(MESSAGE);
  });

  it('starts typing over for a new message', () => {
    const { rerender } = render(<SpeechBubble message={MESSAGE} isTyped />);
    act(() => { vi.advanceTimersByTime(3000); });
    rerender(<SpeechBubble message="Next!" isTyped />);
    expect(bubbleText()).toBe('');
    act(() => { vi.advanceTimersByTime(3000); });
    expect(bubbleText()).toBe('Next!');
  });
});
