import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import type { FakeAudioPlaylist } from '../../../jest/fake-audio-player';
import { openUserTestStore } from '../../../jest/user-test-db';
import { listReciters } from './data/reciters';
import { openAudioTestDb } from './data/test-db';
import { playChapter, resetPlayerForTests } from './player';
import { usePlayerStore } from './playerStore';
import { setReciterId } from './settings';

// Placeholder reciter and timings only: the riwayah key and the times are fixtures, not Quran text.
const mockContent: { executor: SqlExecutor | null } = { executor: null };

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockContent.executor === null) {
      throw new Error('The test content database is not open.');
    }
    return { db: undefined, executor: mockContent.executor };
  },
  useContentDb: () => ({ ready: true, error: null }),
}));

const mockUser: { executor: SqlExecutor | null } = { executor: null };

jest.mock('@/core/db/user/open', () => ({
  openUserDb: () => {
    if (mockUser.executor === null) {
      throw new Error('The test user database is not open.');
    }
    return { db: undefined, executor: mockUser.executor };
  },
  useUserDb: () => ({ ready: true, error: null }),
}));

const RIWAYAH_RESOURCE = 40;
const audio = jest.requireMock<{ createAudioPlaylist: jest.Mock }>('expo-audio');
let executor: SqlExecutor;
let close: () => void;
let userDatabase: { close: () => void };

function fakePlaylist(): FakeAudioPlaylist {
  const value = audio.createAudioPlaylist.mock.results.at(-1)?.value as FakeAudioPlaylist | undefined;
  if (value === undefined) {
    throw new Error('No playlist was created.');
  }
  return value;
}

/** A riwayah reciter with one surah (file 900, 10 s): ayah 0 (basmala), ayah 1 with two words, ayah 2. */
function seed(db: SqlExecutor): void {
  db.run(
    `INSERT INTO chapters (id, name_arabic, name_simple, name_en, revelation_place, revelation_order, verses_count, bismillah_pre, page_start, page_end) VALUES
     (1, 'الفاتحة', 'Al-Fatihah', 'The Opening', 'makkah', 5, 2, 0, 1, 1)`,
  );
  db.run(
    `INSERT INTO verses (id, verse_key, chapter_id, verse_number, juz, hizb, rub_el_hizb, page, sajdah, text_uthmani, text_search) VALUES
     (1, '1:1', 1, 1, 1, 1, 1, 1, 'none', 'a', 'a'),
     (2, '1:2', 1, 2, 1, 1, 1, 1, 'none', 'a', 'a')`,
  );
  db.run(
    `INSERT INTO catalog_resources (resource_id, "group", name, name_ar, version, pack_size_bytes, riwayah_key) VALUES
     (40, 'chapter_recitations', 'Fixture reciter', 'قارئ تجريبي', 1, 1000, 'warsh')`,
  );
  db.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, name, name_ar) VALUES
     (40, 'chapter_recitations', 1, 'c', 0, 'Fixture reciter', 'قارئ تجريبي')`,
  );
  db.run(
    `INSERT INTO recitations (id, resource_id, reciter_name, reciter_name_ar, has_word_segments, riwayah_key) VALUES
     (5, 40, 'Fixture reciter', 'قارئ تجريبي', 1, 'warsh')`,
  );
  db.run(
    `INSERT INTO chapter_audio_files (id, recitation_id, chapter_id, audio_url, duration_ms, format) VALUES
     (900, 5, 1, 'https://example.test/fixture-1.mp3', 10000, 'mp3')`,
  );
  db.run(
    `INSERT INTO riwayah_timings (audio_file_id, ayah, start_ms, end_ms, segments) VALUES
     (900, 0, 0, 1000, NULL),
     (900, 1, 1000, 5000, '[[1,1000,2000],[2,2000,3000]]'),
     (900, 2, 5000, 9500, NULL)`,
  );
}

const state = () => usePlayerStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  resetPlayerForTests();
  storage.remove(storageKeys.audioLastPosition);
  ({ executor, close } = openAudioTestDb());
  seed(executor);
  mockContent.executor = executor;
  const user = openUserTestStore();
  mockUser.executor = user.store.db ?? null;
  userDatabase = user.database;
  setReciterId(RIWAYAH_RESOURCE);
});

afterEach(() => {
  resetPlayerForTests();
  close();
  userDatabase.close();
  mockContent.executor = null;
  mockUser.executor = null;
});

/** Plays the surah and lets its load finish, so the playlist reports `currentTime` seconds. */
async function playAt(currentTime: number, duration = 10): Promise<void> {
  await playChapter(1);
  fakePlaylist().emitStatus({ currentTime, duration, isLoaded: true, playing: true });
}

describe('a riwayah reciter highlights its own ayah and word', () => {
  it('sets the riwayah ayah and word as the position moves, and never a Hafs verse', async () => {
    await playAt(1.5);
    expect(state()).toMatchObject({ activeRiwayahAyah: 1, activeVerseId: null, activeWord: 1 });

    fakePlaylist().emitStatus({ currentTime: 2.5, duration: 10, isLoaded: true, playing: true });
    expect(state()).toMatchObject({ activeRiwayahAyah: 1, activeVerseId: null, activeWord: 2 });
  });

  it('highlights the basmala as ayah 0', async () => {
    await playAt(0.5);
    expect(state()).toMatchObject({ activeRiwayahAyah: 0, activeVerseId: null });
  });

  it('starts on the basmala at the very start of the surah', async () => {
    await playAt(0);
    expect(state().activeRiwayahAyah).toBe(0);
  });

  it('drops the riwayah timings that do not fit the audio and clears the highlight', async () => {
    await playAt(1.5, 10);
    expect(state().activeRiwayahAyah).toBe(1);

    fakePlaylist().emitStatus({ currentTime: 1.5, duration: 2, isLoaded: true, playing: true });
    expect(state()).toMatchObject({ activeRiwayahAyah: null, activeWord: null });
  });
});

describe('the reciter list reads riwayah timings', () => {
  it('counts a riwayah pack that has only riwayah timings as timed', () => {
    const reciter = listReciters(executor).find((row) => row.resourceId === RIWAYAH_RESOURCE);
    expect(reciter?.hasTimings).toBe(true);
    expect(reciter?.riwayahKey).toBe('warsh');
  });
});
