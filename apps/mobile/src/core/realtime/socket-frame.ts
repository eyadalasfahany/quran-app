export type InboundFrame = { event: string; channel?: string; data: unknown };

/** Returned by `parseData` for a `data` string that is not JSON, so the whole frame can be ignored. */
export const INVALID_DATA: unique symbol = Symbol('invalid-data');

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Pusher sends `data` as a JSON string. An object is accepted as it is; a missing `data` stays undefined. */
export function parseData(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch {
    return INVALID_DATA;
  }
}

/** Parses one text frame. Returns null for anything malformed, so the caller can ignore it without throwing. */
export function parseFrame(raw: unknown): InboundFrame | null {
  if (typeof raw !== 'string') {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.event !== 'string') {
    return null;
  }
  const data = parseData(value.data);
  if (data === INVALID_DATA) {
    return null;
  }
  const channel = typeof value.channel === 'string' ? value.channel : undefined;
  return { event: value.event, channel, data };
}

/** Protocol events (`pusher:` and `pusher_internal:`) are handled by the client and never reach a subscriber. */
export function isInternalEvent(event: string): boolean {
  return event.startsWith('pusher:') || event.startsWith('pusher_internal:');
}

export function encodeFrame(event: string, data?: unknown): string {
  return JSON.stringify(data === undefined ? { event } : { event, data });
}
