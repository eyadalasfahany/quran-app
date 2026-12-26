import { groupOf, GROUP_ROWS, runSearchAll, SEARCH_ALL_GROUPS, type GroupTask, type SearchAllGroup, type SearchAllHit } from './searchAll';

const noYield = async () => undefined;

function hit(key: string): SearchAllHit {
  return { kind: 'text', key, snippet: { text: key, highlight: null }, arabic: false, href: '/x' };
}

function group(id: SearchAllGroup['id'], count = 1): SearchAllGroup {
  return { id, hits: Array.from({ length: count }, (_, index) => hit(`${id}-${index}`)), more: false };
}

/** A section that answers when the test releases it. */
function gated(id: SearchAllGroup['id'], result: () => SearchAllGroup[] | Promise<SearchAllGroup[]>) {
  let release!: () => void;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });
  const task: GroupTask = {
    id,
    run: async () => {
      await open;
      return result();
    },
  };
  return { task, release };
}

describe('groupOf', () => {
  it('shows three rows and says there is more when there is a fourth', () => {
    const four = [hit('a'), hit('b'), hit('c'), hit('d')];
    const [only] = groupOf('pages', four);
    expect(only?.hits).toHaveLength(GROUP_ROWS);
    expect(only?.more).toBe(true);
    expect(groupOf('pages', four.slice(0, 3))[0]?.more).toBe(false);
  });

  it('gives no group for no rows', () => {
    expect(groupOf('azkar', [])).toEqual([]);
  });
});

describe('runSearchAll', () => {
  it('publishes the groups in their fixed order, whatever order they arrive in (a late group slots in at its place)', async () => {
    const hadith = gated('hadith', () => [group('hadith')]);
    const tasks: GroupTask[] = [
      { id: 'pages', run: () => [group('pages')] },
      hadith.task,
      { id: 'guides', run: () => [group('guides')] },
      { id: 'places', run: () => [group('places')] },
    ];
    const shown: string[][] = [];
    const done = runSearchAll(tasks, {
      isCurrent: () => true,
      publish: (groups) => shown.push(groups.map((item) => item.id)),
      yieldTurn: noYield,
      holdMs: 0,
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    hadith.release();
    await done;

    expect(shown[0]).toEqual(['pages']);
    expect(shown[shown.length - 1]).toEqual(['places', 'pages', 'hadith', 'guides']);
    for (const list of shown) {
      const indexes = list.map((id) => SEARCH_ALL_GROUPS.indexOf(id as never));
      expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
    }
  });

  it('marks the last publish as finished, and says so even when nothing matched', async () => {
    const calls: { groups: string[]; finished: boolean }[] = [];
    await runSearchAll([{ id: 'pages', run: () => [] }], {
      isCurrent: () => true,
      publish: (groups, finished) => calls.push({ groups: groups.map((item) => item.id), finished }),
      yieldTurn: noYield,
    });
    expect(calls).toEqual([{ groups: [], finished: true }]);
  });

  it('leaves out a section that throws, and keeps the others', async () => {
    const shown: string[][] = [];
    await runSearchAll(
      [
        { id: 'azkar', run: () => { throw new Error('database closed'); } },
        { id: 'duas', run: () => [group('duas')] },
      ],
      {
        isCurrent: () => true,
        publish: (groups) => shown.push(groups.map((item) => item.id)),
        yieldTurn: noYield,
      },
    );
    expect(shown[shown.length - 1]).toEqual(['duas']);
  });

  it('drops a stale query: once a newer query has started, nothing more is run or published', async () => {
    let current = true;
    const ran: string[] = [];
    const published: string[][] = [];
    await runSearchAll(
      [
        { id: 'pages', run: () => (ran.push('pages'), [group('pages')]) },
        {
          id: 'quran',
          run: () => {
            current = false;
            ran.push('quran');
            return [group('quran')];
          },
        },
        { id: 'azkar', run: () => (ran.push('azkar'), [group('azkar')]) },
      ],
      {
        isCurrent: () => current,
        publish: (groups) => published.push(groups.map((item) => item.id)),
        yieldTurn: noYield,
        holdMs: 0,
      },
    );
    expect(ran).toEqual(['pages', 'quran']);
    expect(published).toEqual([['pages']]);
  });

  it('draws a quick search once: the first publish waits for the other sections', async () => {
    const shown: string[][] = [];
    await runSearchAll(
      [
        { id: 'pages', run: () => [group('pages')] },
        { id: 'azkar', run: () => [group('azkar')] },
      ],
      { isCurrent: () => true, publish: (groups) => shown.push(groups.map((item) => item.id)), yieldTurn: noYield },
    );
    expect(shown).toEqual([['pages', 'azkar']]);
  });

  it('never makes the other sections wait for a slow background one', async () => {
    const hadith = gated('hadith', () => [group('hadith')]);
    const shown: string[][] = [];
    const done = runSearchAll([{ ...hadith.task, background: true }, { id: 'azkar', run: () => [group('azkar')] }], {
      isCurrent: () => true,
      publish: (groups) => shown.push(groups.map((item) => item.id)),
      yieldTurn: noYield,
      holdMs: 5,
    });
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(shown).toEqual([['azkar']]);

    hadith.release();
    await done;
    expect(shown[shown.length - 1]).toEqual(['hadith', 'azkar']);
  });

  it('yields to the UI thread before every section', async () => {
    const yields = jest.fn(noYield);
    await runSearchAll(
      [
        { id: 'pages', run: () => [group('pages')] },
        { id: 'azkar', run: () => [group('azkar')] },
      ],
      { isCurrent: () => true, publish: () => undefined, yieldTurn: yields },
    );
    expect(yields).toHaveBeenCalledTimes(2);
  });

  it('publishes a group that arrives with two groups from one section, in order', async () => {
    let last: string[] = [];
    await runSearchAll([{ id: 'quran', run: () => [group('quran'), group('places')] }], {
      isCurrent: () => true,
      publish: (groups, finished) => {
        if (finished) {
          last = groups.map((item) => item.id);
        }
      },
      yieldTurn: noYield,
    });
    expect(last).toEqual(['places', 'quran']);
  });
});
