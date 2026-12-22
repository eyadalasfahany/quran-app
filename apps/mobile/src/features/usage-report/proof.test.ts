import { getUsageProof } from './proof';

describe('getUsageProof', () => {
  it('returns the stub attestation as a promise', async () => {
    const result = getUsageProof('usage:v1:2026-12-21:ios:0:0:0:0:0:0:0:0:0:0:0:0:none:0:0:');
    expect(result).toBeInstanceOf(Promise);
    const proof = await result;
    expect(proof.platform).toBe('ios');
    expect(proof.proof).toMatch(/^stub:v1:[A-Za-z0-9_-]+$/);
  });

  it('gives the same stub on every call', async () => {
    const first = await getUsageProof('a');
    const second = await getUsageProof('b');
    expect(second.proof).toBe(first.proof);
  });
});
