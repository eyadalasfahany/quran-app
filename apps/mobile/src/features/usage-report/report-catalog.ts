import type { SqlExecutor } from '@/core/db/sql-executor';

import { catalogFor } from '@/features/rewards/data/catalog';
import type { BadgeDef } from '@/features/rewards/data/catalog-types';
import { readContentFacts } from '@/features/rewards/data/snapshot';

/** The badge catalog for this content, built by the rewards code (the same one the engine uses). */
export function reportCatalog(contentDb: SqlExecutor): readonly BadgeDef[] {
  return catalogFor(readContentFacts(contentDb));
}
