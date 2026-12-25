import { createMMKV } from 'react-native-mmkv';

// Preferences read on the cold-start path, before the database opens.
// MMKV is a native module, so the app runs in a dev build rather than Expo Go.
export const storage = createMMKV({ id: 'quran-prefs' });

export const storageKeys = {
  onboardingCompleted: 'onboarding.completed',
  // JSON array of tab ids whose intro was dismissed (ADR 0119). Device setting, kept by «مسح البيانات».
  tabIntrosSeen: 'onboarding.tabIntrosSeen',
  locale: 'locale',
  directionReloadPending: 'directionReloadPending',
  selectedResourceIds: 'content.selectedResourceIds',
  contentLastSyncAt: 'content.lastSyncAt',
  appearance: 'appearance',
  darkAfterMaghrib: 'darkAfterMaghrib',
  readerLastVerseKey: 'reader.lastVerseKey',
  readerLastPage: 'reader.lastPage',
  readerMode: 'reader.mode',
  readerMiniCollapsed: 'reader.miniCollapsed',
  readerSettings: 'reader.settings',
  // Ayah share as image (ADR 0120): the card background and shape the person chose, and whether the Taybah logo is shown. Local only.
  shareImage: {
    background: 'reader.shareImageBackground',
    mark: 'reader.shareImageMark',
    shape: 'reader.shareImageShape',
  },
  searchRecentQueries: 'search.recentQueries',
  audioReciterId: 'audio.reciterId',
  audioLastPosition: 'audio.lastPosition',
  audioWifiOnlyDownloads: 'audio.wifiOnlyDownloads',
  dailyReminder: 'settings.dailyReminder',
  dailyReminderTime: 'settings.dailyReminderTime',
  dailyReminderNotificationId: 'settings.dailyReminderNotificationId',

  // JSON array of recent Hadith search queries, newest first, capped at 20 (phase 7, step 14). Personal, local only.
  hadith: {
    searchRecent: 'hadith.searchRecent',
  },

  // JSON array of recent Duas search queries, newest first, capped at 10. Personal, local only.
  duas: {
    searchRecent: 'duas.searchRecent',
    // Whether the reader shows the Arabic text beside the English one (Duas v2, English UI). Personal, local only.
    showArabic: 'duas.showArabic',
  },

  // Seerah: the view the reader chose, `map` or `list` (ADR 0091). Absent until they choose; a screen reader suggests the list.
  seerah: {
    view: 'seerah.view',
    // Whether the reader hid the map's age timeline to its corner capsule (developer, 26 Nov 2026). Tall windows only.
    timelineCollapsed: 'seerah.timelineCollapsed',
  },

  // Azkar preferences (phase 6, step 5). Personal, local only; not cleared by content updates.
  azkar: {
    fontScale: 'azkar.fontScale',
    // JSON map of entry key to the chosen alternative (variation key).
    variationChoice: 'azkar.variationChoice',
    // JSON array of recent Azkar search queries, newest first.
    searchRecent: 'azkar.searchRecent',
    // JSON array of recently opened Azkar scopes, newest first, capped at 10 (ADR 0034 §3).
    recentScopes: 'azkar.recentScopes',
    // JSON: the local day, time zone and coordinates key of the last Azkar reminder sync (ADR 0031 §7).
    remindersSync: 'azkar.remindersSync',
  },

  // Misbaha (ADR 0034 §4). Personal, local only; cleared with the other personal data.
  sibha: {
    // JSON: the count, the target and the label.
    state: 'sibha.state',
    // JSON: the local date and the taps counted on it.
    today: 'sibha.today',
    // The local date the daily misbaha goal was marked done by hand.
    goalDone: 'sibha.goalDone',
  },

  // SVG mushaf packs (ADR 0090). One JSON record per riwayah: the installed version, its checksum and its word-box flag.
  svgMushaf: {
    installed: (key: string) => `svgMushaf.installed.${key}`,
    // The tajweed colour pack of a riwayah (ADR 0121 Part B), kept beside its mushaf record.
    tajweedInstalled: (key: string) => `svgMushaf.tajweedInstalled.${key}`,
  },

  // The riwayah text pack of Shu'bah, Warsh and Qalun (ADR 0100), kept beside the mushaf records.
  riwayahText: {
    installed: (key: string) => `riwayahText.installed.${key}`,
  },

  // Discover Taybah (ADR 0053). Local only; cleared with the other personal data.
  discover: {
    // JSON array of the registry ids the person has completed.
    done: 'discover.done',
    // JSON array of the ids the person has seen as a set (written when the set is finished or the card hidden).
    acknowledged: 'discover.acknowledged',
    // Boolean: the card was hidden with «إخفاء».
    hidden: 'discover.hidden',
    // The registry id of the guided tour's current step, or absent when no tour runs.
    tourStep: 'discover.tourStep',
  },

  // Fiqh: stub device install id for API attestation (ADR 0108), and the last answer of GET /fiqh/status so the tab shows offline as it last was (ADR 0107). Personal, local only.
  fiqh: {
    stubInstallId: 'fiqh.stubInstallId',
    /** The App Attest key id, set only after the server registered it (ADR 0133). */
    attestKeyId: 'fiqh.attestKeyId',
    /** The fiqh question already asked for the notification permission once on this phone (ADR 0132). */
    pushAsked: 'fiqh.pushAsked',
    enabled: 'fiqh.enabled',
  },

  // «What's new» (ADR 0103): JSON array of the announcement ids shown on this phone, oldest first, the last 50.
  whatsNew: {
    seenIds: 'whatsNew.seenIds',
  },

  news: {
    /** The «أخبار طيبة» sheet has been shown once; it never returns by itself (ADR 0134). */
    asked: 'news.asked',
    /** The reader's choice, off until they agree. */
    enabled: 'news.enabled',
    /** The token last sent to the server, possibly registered until `registeredAt` is set. */
    registeredToken: 'news.registeredToken',
    registeredLocale: 'news.registeredLocale',
    registeredAt: 'news.registeredAt',
    /** JSON array of tokens still to delete on the server; a delete waits here until it gets a 204. */
    pendingDeletes: 'news.pendingDeletes',
  },

  // JSON: the daily goals the user chose (ADR 0034 §5). Nothing is on by default.
  dailyGoals: 'dailyGoals',
  // «محاسبة اليوم» (ADR 0153). JSON: the table, the deeds left out, the excuse days and the Home row. Personal.
  muhasaba: 'muhasaba.settings',

  // Hijri calendar adjustment in days, −2 to +2 (ADR 0048). Personal, local only; cleared with the other personal data.
  hijriAdjustDays: 'hijri.adjustDays',

  // Names list layout: grid or list (ADR 0043 A6).
  namesViewMode: 'names.viewMode',
  // Azkar, Duas and Hadith list layouts: grid or list (ADR 0149). Same as namesViewMode.
  azkarViewMode: 'azkar.viewMode',
  duasViewMode: 'duas.viewMode',
  hadithViewMode: 'hadith.viewMode',

  // JSON: the widget snapshot (ADR 0035 §4), read by the home-screen widgets. Local data only; cleared with personal data.
  widgets: {
    snapshot: 'widgets.snapshot',
    /** Last `widgetTapsTotal` merged from the iOS widget App Group snapshot (ADR 0035 §3.5). */
    lastMergedWidgetTaps: 'widgets.lastMergedWidgetTaps',
    /** JSON: last applied watch misbaha seq per install id (`features/watch/misbaha-delta.ts`). */
    watchMerge: 'widgets.watchMerge',
    /** Default home vs lock destination for the add confirm flow (ADR 0054). */
    addDestination: 'widgets.addDestination',
    /** JSON map of Android provider name → true after a successful pin (soft hint only). */
    pinCompleted: 'widgets.pinCompleted',
  },

  // Khatma reminders (ADR 0130 item 9): JSON: the local day, time zone and coordinates key of the last khatma reminder sync.
  khatma: {
    remindersSync: 'khatma.remindersSync',
  },

  // Reminders hub (ADR 0034, 2 Nov 2026). Local only; cleared with the other personal data.
  reminders: {
    // JSON: the Friday Surat al-Kahf reminder: enabled, mode (dhuhr or clock) and clock time.
    friday: 'reminders.friday',
    // JSON: the misbaha daily target reminder: enabled and clock time.
    misbaha: 'reminders.misbaha',
    // JSON: the local day, time zone and coordinates key of the last goal-reminder sync.
    goalsSync: 'reminders.goalsSync',
    // Boolean: the recommended set was offered (shown once, ADR 0034).
    recommendedShown: 'reminders.recommendedShown',
  },

  // Rewards (ADR 0135). Local only. `pauses`: JSON array of { from, to } for the private pause; the others are flags.
  rewards: {
    pauses: 'rewards.pauses',
    introSeen: 'rewards.introSeen',
    backfillDone: 'rewards.backfillDone',
    // The badges earned by the first-launch backfill, listed before they are written, and their count for the one summary.
    backfillPending: 'rewards.backfillPending',
    backfillCount: 'rewards.backfillCount',
    eveningReminder: 'rewards.eveningReminder',
  },

  // Daily usage report (ADR 0137). Local only; cleared with the other personal data. `lastReported`: the 'YYYY-MM-DD' of the
  // last day settled with the server; `since`: the first day this phone reports (the day reports first ran); `pass`: the signed pass the server last returned.
  usage: {
    since: 'usage.since',
    lastReported: 'usage.lastReported',
    pass: 'usage.pass',
  },

  // Quiz (ADR 0140). Local only, cleared with the other personal data. `climb`: the climb over every category (JSON, validated on
  // read); `category`: the chosen category's slug, absent for all; `climbs`: one climb per category (JSON, slug to climb; ADR 0155).
  quiz: {
    climb: 'quiz.climb',
    category: 'quiz.category',
    climbs: 'quiz.climbs',
  },

  // Quiz rooms and «تحدَّ صديقك». Local only, cleared with the other personal data. `session` and `challenge`: the place
  // the phone keeps (JSON, validated on read); `phoneId`: the random id made for rooms only; `lastIcon`, `lastName`: the
  // identity remembered for next time.
  quizRooms: {
    session: 'quizRooms.session',
    challenge: 'quizRooms.challenge',
    phoneId: 'quizRooms.phoneId',
    lastIcon: 'quizRooms.lastIcon',
    lastName: 'quizRooms.lastName',
    /** «كيف نلعب؟» opens by itself once, the first time a room is made or joined (docs/plans/quiz-rooms.md §1.17). */
    howToSeen: 'quizRooms.howToSeen',
  },

  // Notifications shared by prayer and Azkar (ADR 0083).
  notifications: {
    // JSON: each source's last scheduled fire in ms (`prayer`, `azkar`), or null, for the renew reminder.
    renew: 'notifications.renew',
  },

  // Salah data layer
  zakat: {
    prices: 'zakat.prices',
    currency: 'zakat.currency',
    madhhab: 'zakat.madhhab',
    // Suffixed with the currency: the zakat al-fitr value per person the user typed.
    fitrValue: 'zakat.fitrValue',
    reminder: 'zakat.reminder',
    reminderIds: 'zakat.reminderIds',
  },

  salah: {
    locationSource: 'salah.locationSource',
    manualCityId: 'salah.manualCityId',
    manualLat: 'salah.manualLat',
    manualLng: 'salah.manualLng',
    // Per-prayer reminder toggles (persisted in step 3; scheduling lands in step 4).
    bellFajr: 'salah.bell.fajr',
    bellDhuhr: 'salah.bell.dhuhr',
    bellAsr: 'salah.bell.asr',
    bellMaghrib: 'salah.bell.maghrib',
    bellIsha: 'salah.bell.isha',
    // Seasonal bells (ADR 0150): off until the user turns them on.
    bellTaraweeh: 'salah.bell.taraweeh',
    bellZakatFitr: 'salah.bell.zakatFitr',
    bellEid: 'salah.bell.eid',
    bellLastThird: 'salah.bell.lastThird',
    // JSON: the local day, time zone and coordinates key of the last prayer notification sync (ADR 0030 §3).
    notificationsSync: 'salah.notificationsSync',
    // The sound of prayer notifications: a catalogue voice id, 'system' or 'silent' (ADR 0047). One setting for all prayers.
    prayerSound: 'salah.prayerSound',
    // Minutes before prayer time for the iqamah heads-up (ADR 0056). 0, 5, 10, 15, 20 or 30 only; absent means off (0).
    iqamahOffsetMinutes: 'salah.iqamahOffsetMinutes',
    /** The last automatic fix, as a `coordsKey` (2 decimals). Device only; cleared by «مسح البيانات» (ADR 0086). */
    lastAutoCoords: 'salah.lastAutoCoords',
    /** JSON: when the phone was last asked for its location, the time zone then, and whether it had a fix. Device only. */
    lastAutoRead: 'salah.lastAutoRead',
    /** The ISO 3166-1 alpha-2 country of the place, which picks the prayer calculation method (ADR 0116). Device only. */
    countryCode: 'salah.countryCode',
  },
} as const;

/** Per-page QCF V2 font cache metadata (ADR 0011). */
export const qcfV2FontKeys = {
  etag: (page: number) => `qcf-v2.p${page}.etag`,
  lastModified: (page: number) => `qcf-v2.p${page}.lastModified`,
  revalidatedAt: (page: number) => `qcf-v2.p${page}.revalidatedAt`,
} as const;
