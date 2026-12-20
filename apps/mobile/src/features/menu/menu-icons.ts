import type { IconName } from '@/shared/ui/Icon';

/** The Menu cards' icons (screens/frames/menu, #MenuSections), shared with the «What's new» rows (ADR 0103). */
export const MENU_ICON = {
  continueReading: { ios: 'book.pages', android: 'auto_stories' },
  azkar: { ios: 'circle.dotted', android: 'scatter_plot' },
  favorites: { ios: 'star', android: 'star' },
  salah: { ios: 'moon.stars', android: 'mosque' },
  sibha: { ios: 'circle.circle', android: 'adjust' },
  prayerGuide: { ios: 'figure.stand', android: 'accessibility_new' },
  hajjGuide: { ios: 'building.columns', android: 'mosque' },
  umrahGuide: { ios: 'arrow.triangle.2.circlepath', android: 'autorenew' },
  siyamGuide: { ios: 'moon.stars', android: 'nightlight' },
  qibla: { ios: 'safari', android: 'explore' },
  khatma: { ios: 'checkmark.circle', android: 'check_circle' },
  mushaf: { ios: 'book', android: 'menu_book' },
  discover: { ios: 'sparkles', android: 'auto_awesome' },
  listen: { ios: 'headphones', android: 'headphones' },
  myQuran: { ios: 'bookmark', android: 'bookmark' },
  settings: { ios: 'slider.horizontal.3', android: 'tune' },
  sources: { ios: 'info.circle', android: 'info' },
  reminders: { ios: 'bell', android: 'notifications' },
  duas: { ios: 'hands.sparkles', android: 'volunteer_activism' },
  hadith: { ios: 'quote.opening', android: 'format_quote' },
  seerah: { ios: 'map', android: 'map' },
  moon: { ios: 'moon.fill', android: 'dark_mode' },
  hijriCalendar: { ios: 'calendar', android: 'calendar_month' },
  names: { ios: 'square.grid.2x2', android: 'grid_view' },
} as const satisfies Record<string, IconName>;
