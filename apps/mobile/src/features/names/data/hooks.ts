import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { openUserDb } from '@/core/db/user/open';
import { storageKeys } from '@/core/storage/mmkv';
import { useViewMode } from '@/core/storage/useViewMode';
import type { ViewMode } from '@/core/storage/view-mode';
import { useCatalogVersion } from '@/core/sync/catalog-version';

import { hasNamesContent } from './availability';
import { getNameBySlug, getNamesList, listNames } from './content-repository';
import type { NameDetail, NameSummary, NamesListMeta } from './model';

function readOr<T>(fallback: T, read: () => T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

function useContentRevision(): number {
  return useCatalogVersion((state) => state.version);
}

export function useNamesAvailable(): boolean {
  const revision = useContentRevision();
  return useMemo(
    () =>
      readOr(false, () => {
        const { executor } = openContentDb();
        return hasNamesContent(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function useNamesListMeta(): NamesListMeta | null {
  const revision = useContentRevision();
  return useMemo(
    () =>
      readOr(null, () => {
        const { executor } = openContentDb();
        return getNamesList(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function useNamesSummaries(): NameSummary[] {
  const revision = useContentRevision();
  return useMemo(
    () =>
      readOr([], () => {
        const { executor } = openContentDb();
        const { executor: userExecutor } = openUserDb();
        return listNames(executor, userExecutor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function useNameDetail(nameSlug: string): NameDetail | null {
  const revision = useContentRevision();
  return useMemo(
    () =>
      readOr(null, () => {
        const { executor } = openContentDb();
        const { executor: userExecutor } = openUserDb();
        return getNameBySlug(executor, nameSlug, userExecutor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, nameSlug],
  );
}

/** The grid or list layout of the 99 Names list. */
export function useNamesViewMode(): [ViewMode, (mode: ViewMode) => void] {
  return useViewMode(storageKeys.namesViewMode);
}
