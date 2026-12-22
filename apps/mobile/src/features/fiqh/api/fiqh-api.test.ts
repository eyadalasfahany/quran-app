// Production fiqh endpoints (ADR 0107); frames in screens/frames/fiqh.
import { NetworkError } from '@/core/api';
import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  fetchRun,
  fetchSources,
  getFiqhStatus,
  isEverything,
  narrowedToOf,
  startQuestion,
  type FiqhAnswer,
  type FiqhSourceSelection,
} from './fiqh-api';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.1' } } }));

const STUB_ATTESTATION = { platform: 'ios' as const, assertion: 'stub:v1:testinstallid0123456789abcdef' };

jest.mock('../attestation/getFiqhAttestation', () => ({
  getFiqhAttestation: () => STUB_ATTESTATION,
}));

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
    it('posts the trimmed question to /fiqh/questions', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(`  ${QUESTION}  `);

      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8000/api/v1/fiqh/questions');
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body as string)).toEqual({ question: QUESTION, attestation: STUB_ATTESTATION });
    });

    it('sends history only when it is non-empty', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));
      const bodyOf = () => JSON.parse((fetchSpy.mock.calls.at(-1)![1] as RequestInit).body as string);

      await startQuestion(QUESTION, [{ question: 'سؤال سابق — ليس حكمًا' }]);
      expect(bodyOf()).toEqual({
        question: QUESTION,
        attestation: STUB_ATTESTATION,
        history: [{ question: 'سؤال سابق — ليس حكمًا' }],
      });

      await startQuestion(QUESTION, []);
      expect(bodyOf()).not.toHaveProperty('history');

      await startQuestion(QUESTION);
      expect(bodyOf()).not.toHaveProperty('history');
    });

    it('maps 202 to started with the run id', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'started', id: 'run-1' });
    });

    it('sends all_sections: true when allSections is set', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(QUESTION, undefined, { allSections: true });

      const init = fetchSpy.mock.calls[0]![1] as RequestInit;
      expect(JSON.parse(init.body as string)).toEqual({ question: QUESTION, attestation: STUB_ATTESTATION, all_sections: true });
    });

    it('never sends all_sections when allSections is false or the options are absent', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));
      const bodyOf = () => JSON.parse((fetchSpy.mock.calls.at(-1)![1] as RequestInit).body as string);

      await startQuestion(QUESTION, undefined, { allSections: false });
      expect(bodyOf()).not.toHaveProperty('all_sections');

      await startQuestion(QUESTION, undefined, {});
      expect(bodyOf()).not.toHaveProperty('all_sections');
    });

    it('maps a 202 without an id to failed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { status: 'queued' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'failed' });
    });

    it.each([
      [404, 'disabled'],
      [422, 'invalid'],
      [403, 'failed'],
      [503, 'unavailable'],
      [500, 'failed'],
    ])('maps %i to %s', async (status, kind) => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(status, { code: 'x' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind });
    });

    it('maps 429 without a known code to busy', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(429, { code: 'fiqh_rate_limited' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'busy' });
    });

    it('maps 429 fiqh_device_limit_reached to deviceLimit', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(429, { code: 'fiqh_device_limit_reached' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'deviceLimit' });
    });

    it('maps 429 fiqh_daily_spend_cap_reached to spendCap', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(429, { code: 'fiqh_daily_spend_cap_reached' }));

      await expect(startQuestion(QUESTION)).resolves.toEqual({ kind: 'spendCap' });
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

  describe('startQuestion mode and sources', () => {
    // Placeholder book and author names only (ADR 0114 tests use fixtures, never a real title).
    const SELECTION: FiqhSourceSelection = { branches: ['hanafi', 'fatwas'], excluded_books: ['كتاب تجريبي ١'], excluded_authors: [] };

    function sentBody(fetchSpy: jest.SpyInstance): Record<string, unknown> {
      return JSON.parse((fetchSpy.mock.calls.at(-1)![1] as RequestInit).body as string) as Record<string, unknown>;
    }

    it('sends mode only when it is fast', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(QUESTION, undefined, { mode: 'fast' });
      expect(sentBody(fetchSpy)).toMatchObject({ mode: 'fast' });

      await startQuestion(QUESTION, undefined, { mode: 'detailed' });
      expect(sentBody(fetchSpy)).not.toHaveProperty('mode');

      await startQuestion(QUESTION);
      expect(sentBody(fetchSpy)).not.toHaveProperty('mode');
    });

    it('sends sources when the selection leaves something out', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(QUESTION, undefined, { sources: SELECTION });

      expect(sentBody(fetchSpy)).toMatchObject({ sources: SELECTION });
    });

    it('never sends sources when the selection is everything or null', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(QUESTION, undefined, { sources: null });
      expect(sentBody(fetchSpy)).not.toHaveProperty('sources');

      await startQuestion(QUESTION, undefined, { sources: { branches: ['hanafi', 'maliki', 'shafii', 'hanbali', 'fatwas'] } });
      expect(sentBody(fetchSpy)).not.toHaveProperty('sources');
    });

    it('sends no sources with allSections, which searches every source', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(202, { id: 'run-1', status: 'queued' }));

      await startQuestion(QUESTION, undefined, { allSections: true, sources: SELECTION, mode: 'fast' });

      expect(sentBody(fetchSpy)).toEqual({ question: QUESTION, attestation: STUB_ATTESTATION, all_sections: true, mode: 'fast' });
    });
  });

  describe('isEverything', () => {
    it('is true for an absent branch list with nothing excluded, and for all five branches', () => {
      expect(isEverything({})).toBe(true);
      expect(isEverything({ excluded_books: [], excluded_authors: [] })).toBe(true);
      expect(isEverything({ branches: ['hanafi', 'maliki', 'shafii', 'hanbali', 'fatwas'] })).toBe(true);
    });

    it('is false when a branch is left out or a book or author is excluded', () => {
      expect(isEverything({ branches: ['hanafi', 'maliki', 'shafii', 'hanbali'] })).toBe(false);
      expect(isEverything({ excluded_books: ['كتاب تجريبي ١'] })).toBe(false);
      expect(isEverything({ excluded_authors: ['مفتٍ تجريبي ١'] })).toBe(false);
    });
  });

  describe('fetchSources', () => {
    const LIST = { branches: [{ branch: 'hanafi' as const, books: ['كتاب تجريبي ١'], authors: [] }] };

    it('gets /fiqh/sources and returns the list as received', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, LIST));

      expect(await fetchSources()).toEqual(LIST);
      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8000/api/v1/fiqh/sources');
      expect(init.method ?? 'GET').toBe('GET');
    });

    it('returns null on a failed status, a network error or a body without branches', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(503, { message: 'x' }));
      expect(await fetchSources()).toBeNull();

      jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Network request failed'));
      expect(await fetchSources()).toBeNull();

      jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(200, { books: [] }));
      expect(await fetchSources()).toBeNull();
    });

    it('returns null when the body is not JSON', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('not json', { status: 200 }));
      expect(await fetchSources()).toBeNull();
    });
  });

  describe('narrowedToOf', () => {
    const base = { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } as FiqhAnswer;

    it('reads narrowed_to when the answer carries it', () => {
      expect(narrowedToOf({ ...base, narrowed_to: ['hanbali'] } as FiqhAnswer)).toEqual(['hanbali']);
    });

    it('is null when the field is null or missing', () => {
      expect(narrowedToOf({ ...base, narrowed_to: null } as FiqhAnswer)).toBeNull();
      expect(narrowedToOf(base)).toBeNull();
    });
  });

  describe('fetchRun', () => {
    it('gets the run by id and returns it as received', async () => {
      const run = { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null };
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, run));

      await expect(fetchRun('run-1')).resolves.toEqual({ kind: 'run', run });
      const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8000/api/v1/fiqh/questions/run-1');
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

  describe('getFiqhStatus', () => {
    it('returns true when status 200 with enabled true', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { enabled: true }));

      await expect(getFiqhStatus()).resolves.toEqual(true);
    });

    it('returns false when status 200 with enabled false', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { enabled: false }));

      await expect(getFiqhStatus()).resolves.toEqual(false);
    });

    it('returns null on non-200 status', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(404, {}));

      await expect(getFiqhStatus()).resolves.toEqual(null);
    });

    it('returns null on network error', async () => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await expect(getFiqhStatus()).resolves.toEqual(null);
    });

    it('returns null when body is malformed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { nope: true }));

      await expect(getFiqhStatus()).resolves.toEqual(null);
    });

    it('returns null when enabled is not a boolean', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { enabled: 'yes' }));

      await expect(getFiqhStatus()).resolves.toEqual(null);
    });

    it('returns null when body is not JSON', async () => {
      const response = new Response('not json', { status: 200 });
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);

      await expect(getFiqhStatus()).resolves.toEqual(null);
    });
  });
});
