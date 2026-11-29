import type ar from '@/core/i18n/locales/ar.json';

/** The locale keys the guide's steps and surahs are looked up by (steps.ts stores them as plain strings). */
export type GuideStepKey = keyof typeof ar.prayerGuide.steps;
export type GuideSurahKey = keyof typeof ar.prayerGuide.surahs;
