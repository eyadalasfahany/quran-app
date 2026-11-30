import { getCurrentAnnouncement, type Announcement } from '@/core/api';
import { storage, storageKeys } from '@/core/storage/mmkv';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: { version: '1.0.1' },
  },
}));

const announcement: Announcement = {
  id: 1,
  title: { ar: 'FIXTURE announcement 1', en: 'FIXTURE announcement 1' },
  intro: { ar: 'FIXTURE intro 1', en: 'FIXTURE intro 1' },
  image_url: 'https://audio.taybah-app.com/announcements/abc.webp',
  items: [
    {
      title: { ar: 'FIXTURE item 1', en: 'FIXTURE item 1' },
      body: { ar: 'FIXTURE line 1', en: 'FIXTURE line 1' },
      destination: 'tafsir',
      verse_key: '1:2',
    },
  ],
};

describe('getCurrentAnnouncement', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'ar');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('returns null on 204', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));

    await expect(getCurrentAnnouncement()).resolves.toBeNull();
  });

  it('returns the parsed body on 200', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(announcement), { status: 200 }));

    await expect(getCurrentAnnouncement()).resolves.toEqual(announcement);
    expect(String(fetch.mock.calls[0]?.[0])).toBe('http://localhost:8000/api/v1/announcements/current');
  });

  it('rejects on 500', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ type: 'about:blank', status: 500 }), { status: 500 }));

    await expect(getCurrentAnnouncement()).rejects.toThrow('HTTP 500');
  });
});
