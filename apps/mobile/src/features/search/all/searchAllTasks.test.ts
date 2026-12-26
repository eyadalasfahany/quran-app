import { buildSearchAllTasks, type SearchAllAvailability, type SearchAllDeps } from './searchAllTasks';

const NOTHING_INSTALLED: SearchAllAvailability = { hadith: false, azkar: false, duas: false, names: false, seerah: false };
const EVERYTHING: SearchAllAvailability = { hadith: true, azkar: true, duas: true, names: true, seerah: true };

function deps(overrides: Partial<SearchAllDeps>): SearchAllDeps {
  return {
    query: 'حج',
    locale: 'ar',
    t: ((key: string) => key) as never,
    executor: null,
    available: NOTHING_INSTALLED,
    listenHref: '/listen' as never,
    guideIndex: async () => ({ entries: [] }),
    hadithGate: async (task) => task(),
    readHadithRows: async () => [],
    isCurrent: () => true,
    ...overrides,
  };
}

const ids = (tasks: { id: string }[]) => tasks.map((task) => task.id);

describe('buildSearchAllTasks', () => {
  it('builds the always-on sections, and no section whose content is not installed', () => {
    const tasks = buildSearchAllTasks(deps({ query: 'حج' }));

    expect(ids(tasks)).toEqual(['places', 'pages', 'guides']);
  });

  it('adds each section once its content is installed', () => {
    const tasks = buildSearchAllTasks(deps({ query: 'النية', available: EVERYTHING }));

    expect(ids(tasks)).toEqual(['places', 'pages', 'hadith', 'guides', 'azkar', 'duas', 'names', 'seerah']);
  });

  it('leaves out the hadith section when the query is only «ال» (too short to search all collections)', () => {
    const tasks = buildSearchAllTasks(deps({ query: 'ال', available: EVERYTHING }));

    expect(ids(tasks)).not.toContain('hadith');
  });

  it('keeps the order fixed whatever is installed', () => {
    const tasks = buildSearchAllTasks(deps({ query: 'النية', available: { ...EVERYTHING, names: false } }));
    const order = ['places', 'pages', 'hadith', 'guides', 'azkar', 'duas', 'names', 'seerah'];

    expect(ids(tasks)).toEqual(order.filter((id) => ids(tasks).includes(id)));
  });
});
