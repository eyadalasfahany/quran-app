import { ApiError, isAbortError, isNetworkError } from '@/core/api';

import { ROOM_ERROR_CODES, type RoomErrorCode, type RoomFailure } from './types';

/** A failed room request. `failure` is the server's code, `offline` (no answer) or `unknown`. */
export class RoomError extends Error {
  readonly failure: RoomFailure;

  constructor(failure: RoomFailure) {
    super(`Quiz room request failed: ${failure}`);
    this.name = 'RoomError';
    this.failure = failure;
    Object.setPrototypeOf(this, RoomError.prototype);
  }
}

export function isRoomErrorCode(code: unknown): code is RoomErrorCode {
  return typeof code === 'string' && (ROOM_ERROR_CODES as readonly string[]).includes(code);
}

/** Maps anything a request threw to a RoomError. A cancelled request is passed on as it was. */
export function toRoomError(error: unknown): RoomError | unknown {
  if (error instanceof RoomError || isAbortError(error)) {
    return error;
  }
  if (isNetworkError(error)) {
    return new RoomError('offline');
  }
  if (error instanceof ApiError && isRoomErrorCode(error.code)) {
    return new RoomError(error.code);
  }
  return new RoomError('unknown');
}

/** The failure code of a caught error, for branching in the session. */
export function failureOf(error: unknown): RoomFailure | null {
  return error instanceof RoomError ? error.failure : null;
}
