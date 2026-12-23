import { Platform } from 'react-native';

import {
  getFiqhAttestation,
  loadAppIntegrity,
  requestAttestationChallenge,
} from '@/features/fiqh/attestation/getFiqhAttestation';
import { getInstallId, getStubAttestation } from '@/features/fiqh/attestation/getStubAttestation';

import { readReportPass } from './report-state';

export type UsageProof = {
  platform: 'ios' | 'android';
  proof: string;
};

/** The proof is given up after this long and the report goes with the stub: it still counts (ADR 0137). */
const PROOF_TIMEOUT_MS = 10_000;

/** Apple and Google limit how often an app may ask, so a session that keeps failing stops asking. */
const MAX_ATTEMPTS_PER_SESSION = 3;

/** A pass this close to its end is renewed instead of sent. */
const PASS_MARGIN_MS = 60 * 60 * 1000;

let attempts = 0;

/**
 * The proof sent with each daily report (ADR 0137). While the phone holds a pass that has not expired, the stub is enough:
 * the pass proves it. Otherwise it makes one real proof, about once a month: App Attest on iPhone, Play Integrity on
 * Android, where it covers `canonical`. Never throws and never logs; any failure sends the stub.
 */
export async function getUsageProof(canonical: string): Promise<UsageProof> {
  if (hasLivePass(readReportPass(), Date.now()) || attempts >= MAX_ATTEMPTS_PER_SESSION) {
    return stubProof();
  }
  attempts += 1;
  if (Platform.OS !== 'ios') {
    // Falls back to the stub by itself, after its own timeout.
    const attestation = await getFiqhAttestation(canonical);
    return { platform: attestation.platform, proof: attestation.assertion };
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<UsageProof>((resolve) => {
    timer = setTimeout(() => resolve(stubProof()), PROOF_TIMEOUT_MS);
  });
  try {
    return await Promise.race([proveIos().catch(stubProof), giveUp]);
  } finally {
    clearTimeout(timer);
  }
}

function stubProof(): UsageProof {
  const stub = getStubAttestation();
  return { platform: stub.platform, proof: stub.assertion };
}

/** The pass is «v1.<expiry unix>.<mac>». Only the server can check the mac; the phone reads the expiry. */
function hasLivePass(pass: string | null, now: number): boolean {
  const expiry = pass === null ? undefined : /^v1\.(\d{1,12})\./.exec(pass)?.[1];
  return expiry !== undefined && Number(expiry) * 1000 > now + PASS_MARGIN_MS;
}

/** A new key, attested over the challenge and the install id. The server checks it and forgets it, so nothing is stored. */
async function proveIos(): Promise<UsageProof> {
  const integrity = loadAppIntegrity();
  if (integrity === null || !integrity.isSupported) {
    return stubProof();
  }
  const installId = getInstallId();
  const challenge = await requestAttestationChallenge();
  const keyId = await integrity.generateKeyAsync();
  const attestation = await integrity.attestKeyAsync(keyId, `${challenge}:${installId}`);
  return { platform: 'ios', proof: `appattestkey:v1:${installId}:${keyId}:${challenge}:${attestation}` };
}
