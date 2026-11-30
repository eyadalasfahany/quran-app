import type { Announcement, paths } from '@quran/api-contract';

import { apiError, apiGet } from './client';

const CURRENT_PATH = '/announcements/current' satisfies keyof paths;

export type { Announcement };

/** Null when nothing is live (204). Other failures throw; the caller treats them as nothing to show. */
export async function getCurrentAnnouncement(): Promise<Announcement | null> {
  const response = await apiGet(CURRENT_PATH);
  if (response.status === 204) {
    return null;
  }
  if (!response.ok) {
    throw await apiError(response);
  }
  return (await response.json()) as Announcement;
}
