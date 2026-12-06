// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { NetworkError } from '@/core/api';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { fetchRun, startQuestion } from './fiqh-api';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.1' } } }));

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' }, status });
}

describe('fiqh api', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'ar');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  describe('startQuestion', () => {
    it('posts the trimmed question to /dev/fiqh/questions', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(`  ${QUESTION}  `);

      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8000/api/v1/dev/fiqh/questions');
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body as string)).toEqual({ question: QUESTION });
    });

    it('maps 202 to started with the run id', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'started', id: 'run-1' });
    });

    it('maps a 202 without an id to failed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { status: 'queued' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'failed' });
    });

    it.each([
      [404, 'disabled'],
      [422, 'invalid'],
      [429, 'busy'],
      [503, 'unavailable'],
      [500, 'failed'],
    ])('maps %i to %s', async (status, kind) => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(status, { code: 'x' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind });
    });

    it('maps an unreachable server to offline', async () => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'offline' });
    });

    it('keeps NetworkError as offline too', async () => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new NetworkError('unreachable'));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'offline' });
    });
  });

  describe('fetchRun', () => {
    it('gets the run by id and returns it as received', async () => {
      const run = { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null };
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, run));

      await expect(fetchRun('run-1')).resolves.toEqual({ kind: 'run', run });
      const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8000/api/v1/dev/fiqh/questions/run-1');
    });

    it('maps 404 to lost, 503 to unavailable and other errors to failed', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(jsonResponse(404, { code: 'fiqh_agent_disabled' }));
      await expect(fetchRun('x')).resolves.toEqual({ kind: 'lost' });

      fetchSpy.mockResolvedValueOnce(jsonResponse(503, { code: 'fiqh_agent_unavailable' }));
      await expect(fetchRun('x')).resolves.toEqual({ kind: 'unavailable' });

      fetchSpy.mockResolvedValueOnce(jsonResponse(500, {}));
      await expect(fetchRun('x')).resolves.toEqual({ kind: 'failed' });
    });

    it('maps a body without a status to failed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { nope: true }));

      await expect(fetchRun('x')).resolves.toEqual({ kind: 'failed' });
    });

    it('maps an unreachable server to offline', async () => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await expect(fetchRun('x')).resolves.toEqual({ kind: 'offline' });
    });
  });
});
