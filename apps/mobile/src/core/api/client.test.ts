import { apiDelete, apiGet, apiPatch, apiPost, NetworkError } from '@/core/api';
import type { paths } from '@quran/api-contract';
import { storage, storageKeys } from '@/core/storage/mmkv';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: { version: '1.0.1' },
  },
}));

describe('apiPost', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'en');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('posts the JSON body with the app headers', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 202 }));

    const response = await apiPost('/suggestions', { email: 'a@example.com' });

    expect(response.status).toBe(202);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/suggestions');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ email: 'a@example.com' }));
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers.Accept).toBe('application/json');
    expect(headers['Accept-Language']).toBe('en');
    expect(headers['X-Platform']).toMatch(/^(ios|android)$/);
    expect(headers['X-App-Version']).toBe('1.0.1');
  });

  it('returns a 422 response without throwing, so the caller reads its errors', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ errors: {} }), { status: 422 }));

    const response = await apiPost('/suggestions', {});

    expect(response.status).toBe(422);
  });

  it('throws a NetworkError when the server cannot be reached', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    await expect(apiPost('/suggestions', {})).rejects.toBeInstanceOf(NetworkError);
  });
});

describe('apiGet path parameters', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'en');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('fills a {name} placeholder from pathParams, encoded', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));

    await apiGet('/fiqh/questions/{id}', { pathParams: { id: 'a/b c' } });

    const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/fiqh/questions/a%2Fb%20c');
  });
});

/** The quiz room routes are not in the generated contract until the server agent regenerates it. */
const unlisted = (path: string) => path as unknown as keyof paths;

describe('write requests', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'en');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('sends a PATCH with a JSON body and the extra headers', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));

    await apiPatch(unlisted('/quiz/rooms/{id}'), { options: { seconds: 10 } }, { pathParams: { id: 'r1' }, headers: { 'Quiz-Member-Token': 't1' } });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/quiz/rooms/r1');
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe(JSON.stringify({ options: { seconds: 10 } }));
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['Quiz-Member-Token']).toBe('t1');
  });

  it('fills path params on a POST and encodes them once', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));

    await apiPost(unlisted('/quiz/rooms/{id}/answers'), { position: 1 }, { pathParams: { id: 'a/b' } });

    const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/quiz/rooms/a%2Fb/answers');
  });

  it('sends no body and no JSON content type when there is no body', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));

    await apiPost(unlisted('/quiz/rooms/{id}/start'), undefined, { pathParams: { id: 'r1' }, headers: { 'Quiz-Member-Token': 't1' } });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeUndefined();
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBeUndefined();
    expect(headers['Quiz-Member-Token']).toBe('t1');
  });

  it('sends a DELETE without a body', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));

    await apiDelete(unlisted('/quiz/rooms/{id}/members/{seat}'), undefined, { pathParams: { id: 'r1', seat: '3' } });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/quiz/rooms/r1/members/3');
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });
});
