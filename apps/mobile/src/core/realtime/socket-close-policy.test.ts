import { retryPolicyFor } from './socket-close-policy';

describe('retryPolicyFor', () => {
  it('stops for 4000 to 4099, at both ends', () => {
    expect(retryPolicyFor(4000)).toBe('stop');
    expect(retryPolicyFor(4099)).toBe('stop');
  });

  it('retries with the waits for 4100 to 4199', () => {
    expect(retryPolicyFor(4100)).toBe('waits');
    expect(retryPolicyFor(4199)).toBe('waits');
  });

  it('retries at once for 4200 to 4299, at both ends', () => {
    expect(retryPolicyFor(4200)).toBe('now');
    expect(retryPolicyFor(4299)).toBe('now');
  });

  it('uses the waits for anything else, including a normal close and a close with no code', () => {
    expect(retryPolicyFor(1000)).toBe('waits');
    expect(retryPolicyFor(1006)).toBe('waits');
    expect(retryPolicyFor(3999)).toBe('waits');
    expect(retryPolicyFor(4300)).toBe('waits');
    expect(retryPolicyFor(undefined)).toBe('waits');
  });
});
