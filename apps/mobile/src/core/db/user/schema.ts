import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const bookmarkKinds = ['verse', 'page'] as const;
export const highlightColors = ['gold', 'green', 'blue', 'rose'] as const;
export const outboxOps = ['upsert', 'delete'] as const;
export const downloadStatuses = ['queued', 'downloading', 'paused', 'waiting_wifi', 'done', 'failed'] as const;
export const khatmaPlanStatuses = ['active', 'completed', 'abandoned'] as const;
export const khatmaTypes = ['tilawah', 'review', 'tadabbur', 'listening'] as const;

export const NOTE_MAX_CHARACTERS = 10_000;

const syncColumns = {
  clientUpdatedAt: integer('client_updated_at').notNull(),
  deletedAt: integer('deleted_at'),
  dirty: integer('dirty').notNull(),
};

export const bookmarks = sqliteTable(
  'bookmarks',
  {
    id: text('id').primaryKey(),
    verseId: integer('verse_id').notNull(),
    kind: text('kind', { enum: bookmarkKinds }).notNull(),
    page: integer('page'),
    ...syncColumns,
  },
  (table) => [
    index('bookmarks_verse_id_idx').on(table.verseId),
    uniqueIndex('bookmarks_live_kind_verse_idx')
      .on(table.kind, table.verseId)
      .where(sql`${table.deletedAt} is null`),
  ],
);

export const highlights = sqliteTable(
  'highlights',
  {
    id: text('id').primaryKey(),
    verseId: integer('verse_id').notNull(),
    color: text('color', { enum: highlightColors }).notNull(),
    ...syncColumns,
  },
  (table) => [
    index('highlights_verse_id_idx').on(table.verseId),
    uniqueIndex('highlights_live_verse_idx')
      .on(table.verseId)
      .where(sql`${table.deletedAt} is null`),
  ],
);

export const notes = sqliteTable(
  'notes',
  {
    id: text('id').primaryKey(),
    verseId: integer('verse_id').notNull(),
    body: text('body').notNull(),
    ...syncColumns,
  },
  (table) => [
    index('notes_verse_id_idx').on(table.verseId),
    check('notes_body_length', sql`length(${table.body}) between 1 and ${sql.raw(String(NOTE_MAX_CHARACTERS))}`),
  ],
);

// Personal listening history for Home's «آخر ما استمعت إليه». Local only: no sync columns and no outbox.
// Keyed by QF's audio file id, so playing a surah again updates its row; pruned to 20 rows on write.
export const recentListens = sqliteTable('recent_listens', {
  audioFileId: integer('audio_file_id').primaryKey(),
  reciterResourceId: integer('reciter_resource_id').notNull(),
  chapterId: integer('chapter_id').notNull(),
  lastPositionMs: integer('last_position_ms').notNull(),
  playedAt: integer('played_at').notNull(),
});

// Downloaded recitation audio, one row per QF audio file (step 7). Local only: no sync columns, no outbox.
// `audio_url` and `source_size_bytes` snapshot the content row at download time, so verification can tell
// whether QF's file changed. `source_size_bytes` is in the content row's own units (KB for some reciters).
export const downloads = sqliteTable(
  'downloads',
  {
    audioFileId: integer('audio_file_id').primaryKey(),
    reciterResourceId: integer('reciter_resource_id').notNull(),
    chapterId: integer('chapter_id').notNull(),
    audioUrl: text('audio_url').notNull(),
    sourceSizeBytes: integer('source_size_bytes'),
    localPath: text('local_path').notNull(),
    sizeBytes: integer('size_bytes'),
    status: text('status', { enum: downloadStatuses }).notNull(),
    progress: real('progress').notNull().default(0),
    resumeData: text('resume_data'),
    downloadedAt: integer('downloaded_at'),
    verifiedAt: integer('verified_at'),
  },
  (table) => [index('downloads_reciter_resource_id_idx').on(table.reciterResourceId)],
);

export const outbox = sqliteTable(
  'outbox',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    entity: text('entity').notNull(),
    entityId: text('entity_id').notNull(),
    op: text('op', { enum: outboxOps }).notNull(),
    payload: text('payload').notNull(),
    clientUpdatedAt: integer('client_updated_at').notNull(),
    attempts: integer('attempts').notNull().default(0),
  },
  (table) => [uniqueIndex('outbox_entity_idx').on(table.entity, table.entityId)],
);

export const syncMeta = sqliteTable('sync_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// Several khatmas can be active at once (ADR 0130), so there is no unique index on status.
export const khatmaPlans = sqliteTable('khatma_plans', {
  id: text('id').primaryKey(),
  name: text('name'),
  type: text('type', { enum: khatmaTypes }).notNull().default('tilawah'),
  durationDays: integer('duration_days').notNull(),
  startVerseId: integer('start_verse_id').notNull(),
  endVerseId: integer('end_verse_id').notNull().default(6236),
  startDate: text('start_date').notNull(),
  status: text('status', { enum: khatmaPlanStatuses }).notNull(),
  completedAt: integer('completed_at'),
  ...syncColumns,
});

export const khatmaLogs = sqliteTable(
  'khatma_logs',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id').notNull(),
    date: text('date').notNull(),
    pagesRead: integer('pages_read').notNull(),
    lastVerseId: integer('last_verse_id').notNull(),
    ...syncColumns,
  },
  (table) => [
    index('khatma_logs_plan_id_idx').on(table.planId),
    uniqueIndex('khatma_logs_live_plan_date_idx')
      .on(table.planId, table.date)
      .where(sql`${table.deletedAt} is null`),
  ],
);

// Azkar personal state (ADR 0031 §9). Local only: no sync columns and no outbox, so «مسح البيانات» clears them.
export const azkarFavorites = sqliteTable('azkar_favorites', {
  entryKey: text('entry_key').primaryKey(),
  createdAt: integer('created_at').notNull(),
});

// Progress per item, scoped to a session category or chapter and a period (a day, a night, a prayer).
export const azkarProgress = sqliteTable(
  'azkar_progress',
  {
    scopeKey: text('scope_key').notNull(),
    periodKey: text('period_key').notNull(),
    itemKey: text('item_key').notNull(),
    currentCount: integer('current_count').notNull().default(0),
    completedAt: integer('completed_at'),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.scopeKey, table.periodKey, table.itemKey] }),
    index('azkar_progress_scope_period_idx').on(table.scopeKey, table.periodKey),
  ],
);

export const azkarReminderTargetTypes = ['category', 'entry', 'my_dua'] as const;
export const azkarReminderTriggerTypes = ['clock', 'prayer_relative'] as const;

// A reminder preference («وقت التذكير»), not the time of the dhikr. `notification_ids` is a JSON array.
export const azkarReminders = sqliteTable(
  'azkar_reminders',
  {
    id: text('id').primaryKey(),
    targetType: text('target_type', { enum: azkarReminderTargetTypes }).notNull(),
    targetKey: text('target_key').notNull(),
    enabled: integer('enabled').notNull(),
    triggerType: text('trigger_type', { enum: azkarReminderTriggerTypes }).notNull(),
    clockTime: text('clock_time'),
    prayer: text('prayer'),
    offsetMinutes: integer('offset_minutes'),
    notificationIds: text('notification_ids'),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [uniqueIndex('azkar_reminders_target_idx').on(table.targetType, table.targetKey)],
);

// A khatma's own reminder (ADR 0130 item 9). Local only (ADR 0027): no sync columns, no outbox.
export const khatmaReminders = sqliteTable(
  'khatma_reminders',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id').notNull(),
    enabled: integer('enabled').notNull(),
    triggerType: text('trigger_type', { enum: azkarReminderTriggerTypes }).notNull(),
    clockTime: text('clock_time'),
    prayer: text('prayer'),
    offsetMinutes: integer('offset_minutes'),
    notificationIds: text('notification_ids'),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('khatma_reminders_plan_id_idx').on(table.planId)],
);

export const myDuas = sqliteTable('my_duas', {
  id: text('id').primaryKey(),
  title: text('title'),
  body: text('body').notNull(),
  textSearch: text('text_search').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const duaFavorites = sqliteTable('dua_favorites', {
  duaKey: text('dua_key').primaryKey(),
  createdAt: integer('created_at').notNull(),
});

export const namesFavorites = sqliteTable('names_favorites', {
  nameSlug: text('name_slug').primaryKey(),
  createdAt: integer('created_at').notNull(),
});

// Reciter favourites (ADR 0116 decision 9). Local only (ADR 0027): no sync columns, no outbox.
export const reciterFavorites = sqliteTable('reciter_favorites', {
  reciterId: integer('reciter_id').primaryKey(),
  createdAt: integer('created_at').notNull(),
});

// Saved zakat Hijri date. Local only (ADR 0027): no sync columns, no outbox. Single row id=1.
export const zakatDate = sqliteTable('zakat_date', {
  id: integer('id').primaryKey(),
  hijriYear: integer('hijri_year').notNull(),
  hijriMonth: integer('hijri_month').notNull(),
  hijriDay: integer('hijri_day').notNull(),
  savedAt: integer('saved_at').notNull(),
});

// Hadith personal state (ADR 0042 §8, plan step 11). Local only (ADR 0027): no sync columns, no outbox.
// A saved item is a collection slug + hadith number (text), never a database id, book id or chapter id.
// `book_number` is the fallback place when the hadith cannot be confirmed (after a source switch).
// `alias_version` is the highest `hadith_ref_aliases.since_version` already applied to the row (0 = none).
export const hadithBookmarks = sqliteTable(
  'hadith_bookmarks',
  {
    collectionSlug: text('collection_slug').notNull(),
    hadithNumber: text('hadith_number').notNull(),
    bookNumber: text('book_number').notNull(),
    unverified: integer('unverified').notNull().default(0),
    aliasVersion: integer('alias_version').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.collectionSlug, table.hadithNumber] })],
);

// One reading place per collection, separate from the Quran's `reading_position` (ADR 0028).
export const hadithReadingPosition = sqliteTable('hadith_reading_position', {
  collectionSlug: text('collection_slug').primaryKey(),
  hadithNumber: text('hadith_number').notNull(),
  bookNumber: text('book_number').notNull(),
  unverified: integer('unverified').notNull().default(0),
  aliasVersion: integer('alias_version').notNull().default(0),
  updatedAt: integer('updated_at').notNull(),
});

// Fiqh answer modes (ADR 0114).
export const fiqhAnswerModes = ['fast', 'detailed'] as const;

// Fiqh chat (docs/plans/fiqh-chat.md). Local only (ADR 0027): no sync columns, no outbox.
// One active conversation (at most one row).
export const fiqhConversation = sqliteTable('fiqh_conversation', {
  id: text('id').primaryKey(), // client UUID
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  // The answer mode of the conversation (ADR 0114). A new conversation takes the mode of the last one.
  mode: text('mode', { enum: fiqhAnswerModes }).notNull().default('detailed'),
  // The source selection as JSON (`FiqhSourceSelection`); null means every source (ADR 0114).
  sources: text('sources'),
});

// 'pending': sent and still running; answer_payload holds {run_id, started_at} so a reload picks the run up again
export const fiqhTurnStatuses = ['done', 'out_of_scope', 'failed', 'limit', 'pending'] as const;

// One row per turn. Failed and limited turns are saved too (developer, 6 Dec 2026), so the chat looks the same after a restart.
export const fiqhTurns = sqliteTable(
  'fiqh_turns',
  {
    id: text('id').primaryKey(), // client UUID
    conversationId: text('conversation_id').notNull(),
    seq: integer('seq').notNull(), // 0-based, ordered display
    question: text('question').notNull(), // the original user question (UTF-8, never altered)
    // Null unless status = 'done'. Full FiqhRunResource.answer JSON (~10–50 KB).
    answerPayload: text('answer_payload'),
    // The out-of-scope reply; null unless status = 'out_of_scope' (null there too when the engine sent none).
    reply: text('reply'),
    errorKind: text('error_kind'), // FiqhErrorKind; null when status = 'done'
    status: text('status', { enum: fiqhTurnStatuses }).notNull(),
    summaryOutcome: text('summary_outcome', {
      enum: ['shown', 'dropped', 'none', 'unknown'],
    }), // null when status != 'done'
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('fiqh_turns_conversation_seq_idx').on(table.conversationId, table.seq)],
);

// Rewards (ADR 0135): one row per local day per metric. Metric names are listed in features/rewards/data/metrics.ts.
export const activityDays = sqliteTable(
  'activity_days',
  {
    date: text('date').notNull(), // device-local 'YYYY-MM-DD'
    metric: text('metric').notNull(),
    value: integer('value').notNull().default(0),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.date, table.metric] }), index('activity_days_metric_idx').on(table.metric)],
);

// Every mushaf page ever read (at most 604 rows): surah, juz and khatma coverage badges, and one count per page per day.
export const readPages = sqliteTable('read_pages', {
  page: integer('page').primaryKey(),
  firstReadAt: integer('first_read_at').notNull(),
  timesRead: integer('times_read').notNull(),
  lastReadDate: text('last_read_date').notNull(),
});

// Badges earned; `celebrated` = 1 once its celebration sheet was shown (or it was granted silently by the backfill).
export const badgesEarned = sqliteTable('badges_earned', {
  badgeId: text('badge_id').primaryKey(),
  earnedAt: integer('earned_at').notNull(),
  celebrated: integer('celebrated').notNull().default(0),
});

// Quiz answers (ADR 0140, docs/plans/quiz.md §4): one row per answer. `climb_id` is null when the question was answered
// from the all-questions list (it counts toward totals and category medals, never the climb).
export const quizAnswers = sqliteTable(
  'quiz_answers',
  {
    id: text('id').primaryKey(), // client UUID
    questionKey: text('question_key').notNull(),
    category: text('category').notNull(), // category slug
    climbId: text('climb_id'),
    chosen: integer('chosen').notNull(), // option position the reader chose
    correct: integer('correct').notNull(), // 0 or 1
    answeredAt: integer('answered_at').notNull(), // ms
    date: text('date').notNull(), // device-local 'YYYY-MM-DD' (localDateKey)
  },
  (table) => [
    index('quiz_answers_question_key_idx').on(table.questionKey),
    index('quiz_answers_climb_id_idx').on(table.climbId),
    index('quiz_answers_answered_at_idx').on(table.answeredAt),
  ],
);

// «محاسبة اليوم» (ADR 0153): one row per deed the person ticked or unticked on a day. A deed with no row takes what the
// app already knows (activity_days); a row always wins over it.
export const muhasabaDays = sqliteTable(
  'muhasaba_days',
  {
    date: text('date').notNull(), // 'YYYY-MM-DD', the muhasaba day (it ends at Fajr)
    itemKey: text('item_key').notNull(),
    done: integer('done').notNull(), // 0 or 1
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.date, table.itemKey] })],
);
