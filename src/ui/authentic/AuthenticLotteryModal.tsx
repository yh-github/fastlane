/** AuthenticLotteryModal.tsx — A winning lottery ticket in a rain of money (script 116). */
import { useState } from 'react';

const BILLS = 7;

/** Drawn behind the ticket, which is one of the notices at the start of a turn. */
export function FallingBills() {
  const [bills] = useState(() => Array.from({ length: BILLS }, () => ({
    left: Math.floor(Math.random() * 130), delay: Math.random(), duration: 1.5 + Math.random(),
  })));
  return (
    <>
      {bills.map(({ left, delay, duration }, i) => (
        <div
          key={i}
          data-testid="lottery-bill"
          className="sierra-falling-bill"
          style={{ left: `${left}px`, animationDelay: `${delay}s`, animationDuration: `${duration}s, 0.8s` }}
        />
      ))}
    </>
  );
}
