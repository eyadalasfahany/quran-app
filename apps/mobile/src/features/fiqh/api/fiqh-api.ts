// Production fiqh endpoints (ADR 0107); frames in screens/frames/fiqh.
import type { components, paths } from '@quran/api-contract';

import { apiGet, apiPost, isNetworkError } from '@/core/api';

import { getFiqhAttestation } from '../attestation/getFiqhAttestation';

// Typed against the generated contract, so a renamed path fails tsc. The run path is a template: `{id}` is filled by apiGet.
const QUESTIONS_PATH = '/fiqh/questions' satisfies keyof paths;
const QUESTION_PATH = '/fiqh/questions/{id}' satisfies keyof paths;
const STATUS_PATH = '/fiqh/status' satisfies keyof paths;

export type FiqhRun = components['schemas']['FiqhRunResource'];
export type FiqhAnswer = NonNullable<FiqhRun['answer']>;
export type FiqhSection = FiqhAnswer['sections'][number];
export type FiqhQuote = FiqhSection['quotes'][number];
/** One link in a quote: offsets are code points into `quote` (ADR 0113). */
export type FiqhQuoteLink = FiqhQuote['links'][number];
export type FiqhNearestPassage = FiqhSection['nearest_passages'][number];

/** A nearest place's passage in the quote's shape, so the citation sheet can open it (it is not an answer). */
export function nearestAsQuote(passage: FiqhNearestPassage): FiqhQuote {
  return {
    number: 0,
    quote: passage.text,
    passage_id: passage.passage_id,
    citation: passage.citation,
    book: passage.book,
    author: passage.author,
    volume: passage.volume,
    page_start: passage.page_start,
    page_end: passage.page_end,
    url: passage.url,
    focus: null,
    links: [],
  };
}
export type FiqhSummary = NonNullable<FiqhAnswer['summary']>;
export type FiqhProgressEvent = FiqhRun['progress'][number];
/** One source branch: a madhhab or the fatwas (the sections' `branch`). */
export type FiqhBranch = FiqhSection['branch'];
/** The sources the server searched alone, because the question named them (e.g. «عند الحنابلة»); null when it searched all. */
export type FiqhNarrowedTo = ('hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'fatwas')[] | null;

/** The answer's `narrowed_to`, read until the generated contract carries the field (it is not regenerated yet). */
export function narrowedToOf(answer: FiqhAnswer): FiqhNarrowedTo {
  return (answer as { narrowed_to?: FiqhNarrowedTo }).narrowed_to ?? null;
}

export type StartResult =
  | { kind: 'started'; id: string }
  | { kind: 'invalid' }
  | { kind: 'busy' }
  | { kind: 'deviceLimit' }
  | { kind: 'spendCap' }
  | { kind: 'unavailable' }
  | { kind: 'disabled' }
  | { kind: 'offline' }
  | { kind: 'failed' };

export type RunResult =
  | { kind: 'run'; run: FiqhRun }
  /** 404 on the run path: no run has this id (it expired or the service restarted). */
  | { kind: 'lost' }
  | { kind: 'unavailable' }
  | { kind: 'offline' }
  | { kind: 'failed' };

/**
 * Starts one question. The caller polls `fetchRun` with the returned id. `history` (the last questions) is sent only when non-empty.
 * `allSections` is sent only when true: the server then ignores any narrowing and searches every source.
 */
export async function startQuestion(
  question: string,
  history?: { question: string }[],
  options?: { allSections?: boolean },
): Promise<StartResult> {
  let response: Response;
  try {
    const attestation = getFiqhAttestation();
    const historyField = history && history.length > 0 ? { history } : {};
    const allSectionsField = options?.allSections === true ? { all_sections: true } : {};
    response = await apiPost(QUESTIONS_PATH, { question: question.trim(), attestation, ...historyField, ...allSectionsField });
  } catch (error) {
    return isNetworkError(error) ? { kind: 'offline' } : { kind: 'failed' };
  }

  if (response.status === 202) {
    const id = await readId(response);
    return id === null ? { kind: 'failed' } : { kind: 'started', id };
  }
  if (response.status === 404) {
    return { kind: 'disabled' };
  }
  if (response.status === 403) {
    return { kind: 'failed' };
  }
  if (response.status === 422) {
    return { kind: 'invalid' };
  }
  if (response.status === 429) {
    return startResultFor429(await readProblemCode(response));
  }
  if (response.status === 503) {
    return { kind: 'unavailable' };
  }
  return { kind: 'failed' };
}

/** Reads one run. Its progress and, once done, its answer. */
export async function fetchRun(id: string): Promise<RunResult> {
  let response: Response;
  try {
    response = await apiGet(QUESTION_PATH, { pathParams: { id } });
  } catch (error) {
    return isNetworkError(error) ? { kind: 'offline' } : { kind: 'failed' };
  }

  if (response.status === 200) {
    const run = await readRun(response);
    return run === null ? { kind: 'failed' } : { kind: 'run', run };
  }
  if (response.status === 404) {
    return { kind: 'lost' };
  }
  if (response.status === 503) {
    return { kind: 'unavailable' };
  }
  return { kind: 'failed' };
}

function startResultFor429(code: string | null): StartResult {
  if (code === 'fiqh_device_limit_reached') {
    return { kind: 'deviceLimit' };
  }
  if (code === 'fiqh_daily_spend_cap_reached') {
    return { kind: 'spendCap' };
  }
  return { kind: 'busy' };
}

async function readProblemCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string') {
      return body.code;
    }
    return null;
  } catch {
    return null;
  }
}

async function readId(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'id' in body && typeof body.id === 'string') {
      return body.id;
    }
    return null;
  } catch {
    return null;
  }
}

async function readRun(response: Response): Promise<FiqhRun | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'status' in body && 'progress' in body) {
      return body as FiqhRun;
    }
    return null;
  } catch {
    return null;
  }
}

/** Whether the app shows the fiqh tab. Null when it can't be read (offline, an old API without the route, a bad body). */
export async function getFiqhStatus(): Promise<boolean | null> {
  let response: Response;
  try {
    response = await apiGet(STATUS_PATH);
  } catch {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'enabled' in body && typeof body.enabled === 'boolean') {
      return body.enabled;
    }
    return null;
  } catch {
    return null;
  }
}
