import { describe, it, expect } from 'vitest';
import { describeShift } from './useAuthenticWork';

describe('describeShift', () => {
  it('says nothing after an ordinary shift', () => {
    expect(describeShift([{ key: 'action.job.worked' }])).toBeUndefined();
    expect(describeShift(undefined)).toBeUndefined();
  });

  it('tells who garnished the wages', () => {
    const garnished = { key: 'action.job.garnished', params: { amount: 40 } };
    expect(describeShift(garnished)).toBe('Your Landlord garnished $40.');
    expect(describeShift(garnished, true)).toBe("I'm sorry. I had to garnish $40.");
  });

  it('gives a warning together with the garnished wages', () => {
    const line = describeShift([{ key: 'action.job.warning' }, { key: 'action.job.garnished', params: { amount: 5 } }]);
    expect(line?.split('\n')).toHaveLength(2);
  });
});
