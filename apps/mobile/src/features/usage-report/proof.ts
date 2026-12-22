import { getFiqhAttestation } from '@/features/fiqh/attestation/getFiqhAttestation';

export type UsageProof = {
  platform: 'ios' | 'android';
  proof: string;
};

/**
 * The proof sent with each daily report (ADR 0137). Today it is the stub that the fiqh preview uses, which the server
 * accepts for builds before 1.0.8. The 1.0.8 build replaces the body of this file with the real attestation (App Attest on
 * iPhone, Play Integrity on Android), keeping the same signature. `canonical` is the string the proof must cover.
 */
export async function getUsageProof(canonical: string): Promise<UsageProof> {
  void canonical;
  const attestation = getFiqhAttestation();
  return { platform: attestation.platform, proof: attestation.assertion };
}
