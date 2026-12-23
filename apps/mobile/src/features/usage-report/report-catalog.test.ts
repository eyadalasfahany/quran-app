import { fixtureContentFacts, openRewardsContentDb } from '@/features/rewards/data/__fixtures__/rewards-fixtures';
import { catalogFor } from '@/features/rewards/data/catalog';

import { reportCatalog } from './report-catalog';

describe('reportCatalog', () => {
  it('is the rewards catalog read from content.db', () => {
    const opened = openRewardsContentDb();
    try {
      const ids = reportCatalog(opened.executor).map((def) => def.id);
      expect(ids).toContain('pages.total.1');
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
    } finally {
      opened.database.close();
    }
  });

  it('matches the catalog built from the same facts', () => {
    const opened = openRewardsContentDb();
    try {
      expect(reportCatalog(opened.executor).length).toBe(catalogFor(fixtureContentFacts()).length);
    } finally {
      opened.database.close();
    }
  });
});
