import { apiBaseUrl } from '@/core/api/base-url';

/**
 * The WebSocket origin for an API base URL: https becomes wss, http becomes ws, and host and port are kept.
 * A release build accepts https only, so a plain-text socket never ships.
 */
export function socketOriginFromBaseUrl(baseUrl: string, dev: boolean = __DEV__): string {
  const url = new URL(baseUrl);
  if (url.protocol === 'https:') {
    return `wss://${url.host}`;
  }
  if (url.protocol === 'http:' && dev) {
    return `ws://${url.host}`;
  }
  throw new Error('The API base URL must be https in a release build.');
}

/** The WebSocket origin of the API the app already calls. */
export function realtimeOrigin(): string {
  return socketOriginFromBaseUrl(apiBaseUrl());
}

/** The Pusher protocol 7 address: `<origin>/app/<key>?protocol=7&client=taybah&version=1`. */
export function socketUrl(origin: string, appKey: string): string {
  return `${origin.replace(/\/+$/, '')}/app/${encodeURIComponent(appKey)}?protocol=7&client=taybah&version=1`;
}
