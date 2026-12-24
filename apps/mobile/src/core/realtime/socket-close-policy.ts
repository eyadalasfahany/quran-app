/**
 * What the client does after a socket closes or reports an error:
 * `stop` = failed, no retry; `now` = retry at once; `waits` = retry after the backoff waits.
 */
export type RetryPolicy = 'stop' | 'now' | 'waits';

export function retryPolicyFor(code: number | undefined): RetryPolicy {
  if (code !== undefined && code >= 4000 && code <= 4099) {
    return 'stop';
  }
  if (code !== undefined && code >= 4200 && code <= 4299) {
    return 'now';
  }
  return 'waits';
}
