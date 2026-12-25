import type { Href } from 'expo-router';

/** «محاسبة اليوم» (ADR 0153): app/muhasaba/*. */
export const muhasabaHref = {
  today: '/muhasaba' as Href,
  day: (date: string): Href => `/muhasaba?date=${encodeURIComponent(date)}` as Href,
  week: '/muhasaba/week' as Href,
  setup: '/muhasaba/setup' as Href,
};

/** The sheet's own page, for the credit. */
export const AMGAD_SAMIR_URL = 'https://www.amgadsamir.com/accountability';
