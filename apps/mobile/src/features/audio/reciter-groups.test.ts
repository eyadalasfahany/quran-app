import {
  flattenReciterGroups,
  groupRecitersByRiwayah,
  isPartialRecording,
  isReciterUnavailable,
  riwayahGroupOf,
} from './reciter-groups';
import type { ReciterEntry } from './reciter-list';

// Placeholder reciters: numbers only, no names.
function reciter(resourceId: number, riwayahKey: string | null, extra: Partial<ReciterEntry> = {}): ReciterEntry {
  return {
    resourceId,
    name: `FIXTURE reciter ${resourceId}`,
    nameAr: null,
    installed: false,
    hasTimings: false,
    isDefault: false,
    style: null,
    riwayahKey,
    audioFileCount: 0,
    ...extra,
  };
}

describe('riwayahGroupOf', () => {
  it('maps the known keys and sends null, empty and unknown keys to Hafs', () => {
    expect(riwayahGroupOf('warsh')).toBe('warsh');
    expect(riwayahGroupOf('duri')).toBe('duri');
    expect(riwayahGroupOf(null)).toBe('hafs');
    expect(riwayahGroupOf('')).toBe('hafs');
    expect(riwayahGroupOf('unknown-key')).toBe('hafs');
  });
});

describe('groupRecitersByRiwayah', () => {
  const catalogue = [
    reciter(1, 'warsh'),
    reciter(2, 'hafs'),
    reciter(3, null),
    reciter(4, 'qalun'),
    reciter(5, 'hafs'),
    reciter(6, 'shubah'),
    reciter(7, 'nope'),
    reciter(8, 'duri'),
  ];

  it('orders the groups Hafs, Shu\'bah, Warsh, Qalun, al-Duri', () => {
    expect(groupRecitersByRiwayah(catalogue).map((group) => group.key)).toEqual([
      'hafs',
      'shubah',
      'warsh',
      'qalun',
      'duri',
    ]);
  });

  it('puts null and unknown keys in Hafs, in catalogue order', () => {
    const hafs = groupRecitersByRiwayah(catalogue)[0];
    expect(hafs?.reciters.map((row) => row.resourceId)).toEqual([2, 3, 5, 7]);
  });

  it('keeps catalogue order inside a group, regardless of input order', () => {
    const shuffled = [reciter(9, 'warsh'), reciter(3, 'warsh'), reciter(6, 'warsh')];
    const warsh = groupRecitersByRiwayah(shuffled)[0];
    expect(warsh?.reciters.map((row) => row.resourceId)).toEqual([9, 3, 6]);
  });

  it('omits empty groups', () => {
    const groups = groupRecitersByRiwayah([reciter(1, 'warsh')]);
    expect(groups.map((group) => group.key)).toEqual(['warsh']);
  });

  it('returns no groups for an empty list', () => {
    expect(groupRecitersByRiwayah([])).toEqual([]);
  });
});

describe('flattenReciterGroups', () => {
  it('gives each group a header with its count, followed by its reciters', () => {
    const groups = groupRecitersByRiwayah([reciter(1, null), reciter(2, 'warsh')]);
    const items = flattenReciterGroups(groups);
    expect(items.map((item) => (item.kind === 'header' ? `header:${item.key}:${item.count}` : `reciter:${item.reciter.resourceId}`))).toEqual([
      'header:hafs:1',
      'reciter:1',
      'header:warsh:1',
      'reciter:2',
    ]);
  });

  it('returns an empty list for no groups', () => {
    expect(flattenReciterGroups([])).toEqual([]);
  });
});

describe('isReciterUnavailable', () => {
  it('is true for an installed reciter with zero audio files, only', () => {
    expect(isReciterUnavailable({ installed: true, audioFileCount: 0 })).toBe(true);
    expect(isReciterUnavailable({ installed: true, audioFileCount: 1 })).toBe(false);
    expect(isReciterUnavailable({ installed: false, audioFileCount: 0 })).toBe(false);
  });
});

describe('isPartialRecording', () => {
  it.each([
    [0, false],
    [1, true],
    [113, true],
    [114, false],
  ])('at %i audio files gives %s', (count, partial) => {
    expect(isPartialRecording({ installed: true, audioFileCount: count })).toBe(partial);
  });

  it('is false for a reciter that is not installed', () => {
    expect(isPartialRecording({ installed: false, audioFileCount: 5 })).toBe(false);
  });
});
