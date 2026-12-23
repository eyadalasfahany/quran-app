import type { paths } from '@quran/api-contract';

import { apiDelete, apiError, apiPut } from './client';

const PUSH_SUBSCRIPTION_PATH = '/push-subscription' satisfies keyof paths;

export type PushPlatform = 'ios' | 'android';

/** Adds this phone to «أخبار طيبة», or refreshes its language and date. Resolves on 204; any other status throws. */
export async function putPushSubscription(token: string, platform: PushPlatform, locale: 'ar' | 'en'): Promise<void> {
  const response = await apiPut(PUSH_SUBSCRIPTION_PATH, { token, platform, locale });
  if (!response.ok) {
    throw await apiError(response);
  }
}

/** Removes this phone from «أخبار طيبة». Resolves on 204, also for an unknown token; any other status throws. */
export async function deletePushSubscription(token: string): Promise<void> {
  const response = await apiDelete(PUSH_SUBSCRIPTION_PATH, { token });
  if (!response.ok) {
    throw await apiError(response);
  }
}
