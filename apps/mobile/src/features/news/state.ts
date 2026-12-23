import { storage, storageKeys } from '@/core/storage/mmkv';

const KEYS = storageKeys.news;

/** The phone's last registration: the token, the language sent with it, and when the server last confirmed it. */
export type Registration = {
  token: string;
  locale: string | null;
  at: number | null;
};

export function isNewsEnabled(): boolean {
  return storage.getBoolean(KEYS.enabled) === true;
}

const enabledListeners = new Set<() => void>();

/** Calls `listener` whenever the choice changes, so the Settings row follows a change made elsewhere (clear data). */
export function subscribeNewsEnabled(listener: () => void): () => void {
  enabledListeners.add(listener);
  return () => {
    enabledListeners.delete(listener);
  };
}

export function setNewsEnabled(enabled: boolean): void {
  storage.set(KEYS.enabled, enabled);
  enabledListeners.forEach((listener) => listener());
}

export function isNewsAsked(): boolean {
  return storage.getBoolean(KEYS.asked) === true;
}

export function markNewsAsked(): void {
  storage.set(KEYS.asked, true);
}

export function unmarkNewsAsked(): void {
  storage.remove(KEYS.asked);
}

export function readRegistration(): Registration | null {
  const token = storage.getString(KEYS.registeredToken);
  if (token === undefined) {
    return null;
  }
  return {
    token,
    locale: storage.getString(KEYS.registeredLocale) ?? null,
    at: storage.getNumber(KEYS.registeredAt) ?? null,
  };
}

/** Records a token as possibly registered, before the request: no date and no language until the server confirms it. */
export function setPossibleRegistration(token: string): void {
  storage.set(KEYS.registeredToken, token);
  storage.remove(KEYS.registeredLocale);
  storage.remove(KEYS.registeredAt);
}

/** The server answered 204 for this token, in this language, at this time. */
export function confirmRegistration(locale: string, at: number): void {
  storage.set(KEYS.registeredLocale, locale);
  storage.set(KEYS.registeredAt, at);
}

export function clearRegistration(): void {
  storage.remove(KEYS.registeredToken);
  storage.remove(KEYS.registeredLocale);
  storage.remove(KEYS.registeredAt);
}

export function readPendingDeletes(): string[] {
  const raw = storage.getString(KEYS.pendingDeletes);
  if (raw === undefined) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((token): token is string => typeof token === 'string') : [];
  } catch {
    return [];
  }
}

function writePendingDeletes(tokens: string[]): void {
  if (tokens.length === 0) {
    storage.remove(KEYS.pendingDeletes);
    return;
  }
  storage.set(KEYS.pendingDeletes, JSON.stringify(tokens));
}

/** Queues a token for deletion on the server. A token is never registered and queued at once. */
export function queueDelete(token: string): void {
  const tokens = readPendingDeletes();
  if (!tokens.includes(token)) {
    writePendingDeletes([...tokens, token]);
  }
}

export function unqueueDelete(token: string): void {
  writePendingDeletes(readPendingDeletes().filter((queued) => queued !== token));
}
