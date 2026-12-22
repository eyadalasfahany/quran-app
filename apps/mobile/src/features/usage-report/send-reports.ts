import { Platform } from 'react-native';

import type { components, paths } from '@quran/api-contract';
import { apiPost, isNetworkError } from '@/core/api';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import { openContentDb } from '@/core/db/content/open';
import { networkIsOffline } from '@/core/network/network-state';
import { localDateKey, type RewardsStore } from '@/features/rewards/data/activity-repository';
import type { BadgeDef } from '@/features/rewards/data/catalog-types';
import { readPauses } from '@/features/rewards/data/pauses';

import { canonicalReport } from './canonical';
import { buildReportBody } from './build-report';
import { getUsageProof, type UsageProof } from './proof';
import { reportCatalog } from './report-catalog';
import { readLastReported, readReportPass, reportingSince, writeLastReported, writeReportPass } from './report-state';
import { dayHasActivity, reportableDays } from './reportable-days';

type ReportRequest = components['schemas']['StoreUsageDailyReportRequest'];
type ReportAnswer = components['schemas']['UsageReportAnswerResource'];

const REPORT_PATH = '/usage/daily-reports' satisfies keyof paths;

/**
 * How a run ended (ADR 0137). `offline`: no connection, or the request never reached the server; the days stay for the
 * next try. `failed`: the server answered with an error other than 422, or something went wrong on the phone; the days
 * stay too. `done`: every reportable day was settled, or there was nothing to send.
 */
export type ReportRunOutcome = 'done' | 'offline' | 'failed';

export type SendReportsDeps = {
  db: SqlExecutor;
  now: () => number;
  post: (body: ReportRequest) => Promise<Response>;
  proof: (canonical: string) => Promise<UsageProof>;
  isOnline: () => boolean;
  /** The badge catalog. Read only when there is a day to send. */
  catalog: () => readonly BadgeDef[];
};

/** Each dependency is read only when the caller did not pass it, so a test never opens the device databases. */
function resolveDeps(overrides: Partial<SendReportsDeps>): SendReportsDeps {
  return {
    db: overrides.db ?? openUserDb().executor,
    now: overrides.now ?? Date.now,
    post: overrides.post ?? ((body) => apiPost(REPORT_PATH, body)),
    proof: overrides.proof ?? getUsageProof,
    isOnline: overrides.isOnline ?? (() => !networkIsOffline()),
    catalog: overrides.catalog ?? (() => reportCatalog(openContentDb().executor)),
  };
}

function reportPlatform(): 'ios' | 'android' {
  return Platform.OS === 'android' ? 'android' : 'ios';
}

function isAccepted(status: number): boolean {
  return status >= 200 && status < 300;
}

/** The answer's pass when it has one; anything else (no body, a bad body) reads as no pass. */
async function passFrom(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    const answer = body as Partial<ReportAnswer> | null;
    return typeof answer?.pass === 'string' ? answer.pass : null;
  } catch {
    return null;
  }
}

let inFlight: Promise<ReportRunOutcome> | null = null;

/**
 * Sends the finished days still waiting, oldest first, one request at a time (ADR 0137). A second call while a run is
 * going returns that run's promise. It never throws and never logs report content, proof or pass.
 */
export function sendPendingReports(overrides: Partial<SendReportsDeps> = {}): Promise<ReportRunOutcome> {
  if (inFlight !== null) {
    return inFlight;
  }
  const run = (async () => runReports(resolveDeps(overrides)))()
    .catch((): ReportRunOutcome => 'failed')
    .finally(() => {
      inFlight = null;
    });
  inFlight = run;
  return run;
}

async function runReports(deps: SendReportsDeps): Promise<ReportRunOutcome> {
  const store: RewardsStore = { db: deps.db, now: deps.now };
  const today = localDateKey(deps.now());
  const lastReported = readLastReported();
  const since = reportingSince(today);
  const days = reportableDays(store, today, lastReported).filter((day) => day >= since);
  if (days.length === 0) {
    return 'done';
  }

  const catalog = deps.catalog();
  let previous = lastReported;
  for (const date of days) {
    try {
      if (!deps.isOnline()) {
        return 'offline';
      }
      // Cleared since the list was made: nothing to send, nothing to write.
      if (!dayHasActivity(store, date)) {
        continue;
      }

      const body = buildReportBody({
        store,
        date,
        previousDate: previous,
        platform: reportPlatform(),
        catalog,
        pauses: readPauses(),
      });
      const { proof } = await deps.proof(canonicalReport(body));
      // The data may have been cleared while the proof was made. Check again right before the request.
      if (!dayHasActivity(store, date)) {
        return 'done';
      }
      const response = await deps.post({ ...body, proof, pass: readReportPass() });

      if (isAccepted(response.status)) {
        const pass = await passFrom(response);
        if (!dayHasActivity(store, date)) {
          return 'done';
        }
        writeLastReported(date);
        if (pass !== null) {
          writeReportPass(pass);
        }
        previous = date;
        continue;
      }

      if (response.status === 422) {
        // The server will never accept this day, so it is settled and the run goes on.
        if (!dayHasActivity(store, date)) {
          return 'done';
        }
        writeLastReported(date);
        previous = date;
        continue;
      }

      return 'failed';
    } catch (error) {
      return isNetworkError(error) ? 'offline' : 'failed';
    }
  }
  return 'done';
}
