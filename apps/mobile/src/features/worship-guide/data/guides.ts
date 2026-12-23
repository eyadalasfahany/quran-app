import type { GuideTab } from './steps';

export const WORSHIP_GUIDES = ['hajj', 'umrah', 'siyam'] as const;

/** The guide a route param names (`/worship-guide/[guide]`), or null for anything that is not one of the three. */
export function parseWorshipGuide(value: string | string[] | undefined): GuideTab | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return WORSHIP_GUIDES.find((guide) => guide === candidate) ?? null;
}
