import { useCatalogVersion } from '@/core/sync/catalog-version';
import { useQuizVersion } from '../quiz-store';

/** Changes when the quiz data may have changed: a write (`quiz-store`) or a content pack installed (`catalog-version`). */
export function useQuizRevision(): string {
  const quiz = useQuizVersion();
  const catalog = useCatalogVersion((state) => state.version);
  return `${quiz}:${catalog}`;
}

/** Runs a read and returns `fallback` if it throws (no database yet). The hooks never crash a screen. */
export function readOr<T>(fallback: T, read: () => T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}
