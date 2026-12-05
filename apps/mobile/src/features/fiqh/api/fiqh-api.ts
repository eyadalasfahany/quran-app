// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import type { components, paths } from '@quran/api-contract';

import { apiGet, apiPost, isNetworkError } from '@/core/api';

// Typed against the generated contract, so a renamed path fails tsc. The run path is a template: `{id}` is filled by apiGet.
const QUESTIONS_PATH = '/dev/fiqh/questions' satisfies keyof paths;
const QUESTION_PATH = '/dev/fiqh/questions/{id}' satisfies keyof paths;

export type FiqhRun = components['schemas']['FiqhRunResource'];
export type FiqhAnswer = NonNullable<FiqhRun['answer']>;
export type FiqhSection = FiqhAnswer['sections'][number];
export type FiqhQuote = FiqhSection['quotes'][number];
export type FiqhSummary = NonNullable<FiqhAnswer['summary']>;
export type FiqhProgressEvent = FiqhRun['progress'][number];

export type StartResult =
  | { kind: 'started'; id: string }
  | { kind: 'invalid' }
  | { kind: 'busy' }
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

/** Starts one question. The caller polls `fetchRun` with the returned id. */
export async function startQuestion(question: string): Promise<StartResult> {
  let response: Response;
  try {
    response = await apiPost(QUESTIONS_PATH, { question: question.trim() });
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
  if (response.status === 422) {
    return { kind: 'invalid' };
  }
  if (response.status === 429) {
    return { kind: 'busy' };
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
