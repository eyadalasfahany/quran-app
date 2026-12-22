import { Platform } from 'react-native';

import { deletePushSubscription, putPushSubscription, type PushPlatform } from '@/core/api';
import { getLocale } from '@/core/i18n';
import { ensureNotificationChannel, NOTIFICATION_CHANNELS } from '@/features/notifications/channels';
import { readExpoPushToken } from '@/features/notifications/push-token';

import { readPhonePermission } from './permission';
import {
  clearRegistration,
  confirmRegistration,
  isNewsEnabled,
  readPendingDeletes,
  readRegistration,
  queueDelete,
  setPossibleRegistration,
  unqueueDelete,
  type Registration,
} from './state';

/** A registration is renewed at most once a week (ADR 0134). */
const RENEW_MS = 7 * 24 * 60 * 60 * 1000;

let running: Promise<void> | null = null;
let again = false;

/**
 * Brings the server in line with the reader's choice. One run at a time: a request made during a run runs once more
 * after it, so the last choice always wins, even when it changed while a request was in flight. Never throws; a failed
 * step waits for the next trigger (launch, foreground, or a choice).
 */
export function requestNewsSync(): Promise<void> {
  again = true;
  if (running === null) {
    running = drain();
  }
  return running;
}

async function drain(): Promise<void> {
  while (again) {
    again = false;
    try {
      await syncOnce();
    } catch {
      // Silent: the next trigger retries.
    }
  }
  // Cleared in the same tick as the last check, so a request made now starts a new run.
  running = null;
}

async function syncOnce(): Promise<void> {
  if (!isNewsEnabled() && readRegistration() === null && readPendingDeletes().length === 0) {
    return;
  }
  const permission = await readPhonePermission();
  if (!isNewsEnabled() || permission !== 'granted') {
    const registration = readRegistration();
    if (registration !== null) {
      queueDelete(registration.token);
      clearRegistration();
    }
    await flushDeletes();
    return;
  }
  if (Platform.OS === 'android') {
    await ensureNotificationChannel(NOTIFICATION_CHANNELS.news);
  }
  const token = await readExpoPushToken();
  if (token !== null) {
    await registerIfNeeded(token);
  }
  await flushDeletes();
}

/** Sends the registration when this phone has none, its token or language changed, or it is older than a week. */
async function registerIfNeeded(token: string): Promise<void> {
  const locale = getLocale();
  const previous = readRegistration();
  if (previous !== null && previous.token !== token) {
    queueDelete(previous.token);
  }
  if (!needsRegistration(previous, token, locale, Date.now())) {
    return;
  }
  unqueueDelete(token);
  setPossibleRegistration(token);
  await putPushSubscription(token, pushPlatform(), locale);
  // Only a confirmation for the token still registered: a choice made during the request has already moved it on.
  if (readRegistration()?.token === token) {
    confirmRegistration(locale, Date.now());
  }
}

export function needsRegistration(
  registration: Registration | null,
  token: string,
  locale: string,
  now: number,
): boolean {
  return (
    registration === null ||
    registration.token !== token ||
    registration.at === null ||
    registration.locale !== locale ||
    now - registration.at > RENEW_MS
  );
}

/** Deletes each queued token; a token leaves the queue only on a 204 and stays for the next trigger otherwise. */
async function flushDeletes(): Promise<void> {
  for (const token of readPendingDeletes()) {
    await deletePushSubscription(token);
    unqueueDelete(token);
  }
}

function pushPlatform(): PushPlatform {
  return Platform.OS === 'android' ? 'android' : 'ios';
}
