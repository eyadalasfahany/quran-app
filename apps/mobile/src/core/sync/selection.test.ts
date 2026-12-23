import type { ContentManifestResource } from '@quran/api-contract';

import { storage } from '@/core/storage/mmkv';

import { selectedResourceIds, writeSavedSelectionIds } from './selection';

const resource = (id: number, group: string) => ({ group, id, key: `r${id}` }) as unknown as ContentManifestResource;
const manifest = [resource(1, 'mushafs'), resource(2, 'names'), resource(3, 'azkar'), resource(4, 'tafsirs')];

describe('selectedResourceIds', () => {
  beforeEach(() => storage.clearAll());

  it('installs the 99 Names pack with Azkar by default, but no tafsir', () => {
    expect(selectedResourceIds(manifest)).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(selectedResourceIds(manifest)).not.toContain(4);
  });

  it('adds the 99 Names pack to a saved selection that predates it', () => {
    writeSavedSelectionIds([1]);

    expect(selectedResourceIds(manifest)).toEqual(expect.arrayContaining([1, 2]));
  });
});
