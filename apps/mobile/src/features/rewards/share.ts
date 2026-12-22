import { Share } from 'react-native';

import { formatNumber, i18n, type Locale } from '@/core/i18n';

import type { StreakId } from './state/contract';

/** The website link that ends every share (the app has no other public site constant). */
export const SHARE_WEBSITE_URL = 'https://taybah-app.com';

function localeNow(): Locale {
  return i18n.language === 'en' ? 'en' : 'ar';
}

function send(message: string): void {
  void Share.share({ message: `${message}\n${SHARE_WEBSITE_URL}` }).catch(() => undefined);
}

/** Shares a badge as text: its title and the invitation, then the website link. */
export function shareBadge(title: string): void {
  send(i18n.t('rewards.share.badge', { title }));
}

/** Shares a streak as text: its length in days and the invitation, then the website link. */
export function shareStreak(streak: StreakId, days: number): void {
  const locale = localeNow();
  const formatted = i18n.t('rewards.streak.days', { count: days, formatted: formatNumber(days, locale) });
  const key = streak === 'reading' ? 'rewards.share.readingStreak' : 'rewards.share.azkarStreak';
  send(i18n.t(key, { days: formatted }));
}
