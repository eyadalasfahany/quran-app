import { eventsFixture, makeEvent } from '../fixtures';
import { groupEventsBySection, neighbours } from './list';

describe('groupEventsBySection', () => {
  it('follows book position across sections, one run per consecutive section', () => {
    const events = [
      makeEvent({ id: 'c', position: 3, sectionId: 's2' }),
      makeEvent({ id: 'a', position: 1, sectionId: 's1' }),
      makeEvent({ id: 'b', position: 2, sectionId: 's2' }),
      makeEvent({ id: 'd', position: 4, sectionId: 's3' }),
    ];
    expect(groupEventsBySection(events).map((run) => [run.sectionId, run.events.map((event) => event.id)])).toEqual([
      ['s1', ['a']],
      ['s2', ['b', 'c']],
      ['s3', ['d']],
    ]);
  });

  it('starts a new run when a section comes back after another', () => {
    const events = [
      makeEvent({ id: 'a', position: 1, sectionId: 's1' }),
      makeEvent({ id: 'b', position: 2, sectionId: 's2' }),
      makeEvent({ id: 'c', position: 3, sectionId: 's1' }),
    ];
    expect(groupEventsBySection(events).map((run) => run.sectionId)).toEqual(['s1', 's2', 's1']);
  });

  it('lists every event once, and nothing for no events', () => {
    expect(groupEventsBySection(eventsFixture).flatMap((run) => run.events.map((event) => event.id))).toEqual(eventsFixture.map((event) => event.id));
    expect(groupEventsBySection([])).toEqual([]);
  });
});

describe('neighbours', () => {
  it('returns the previous and next in book order', () => {
    const result = neighbours(eventsFixture, 'e005');
    expect([result.previous?.id, result.next?.id, result.index, result.total]).toEqual(['e004', 'e006', 5, 10]);
  });

  it('has no previous at the start and no next at the end', () => {
    expect(neighbours(eventsFixture, 'e001').previous).toBeNull();
    expect(neighbours(eventsFixture, 'e010').next).toBeNull();
  });

  it('an unspecified event sits between its book neighbours', () => {
    const result = neighbours(eventsFixture, 'e008');
    expect([result.previous?.id, result.next?.id]).toEqual(['e007', 'e009']);
  });

  it('handles an unknown id and unsorted input', () => {
    expect(neighbours(eventsFixture, 'zzz')).toEqual({ previous: null, next: null, index: 0, total: 10 });
    const result = neighbours([makeEvent({ id: 'b', position: 2 }), makeEvent({ id: 'a', position: 1 })], 'b');
    expect(result.previous?.id).toBe('a');
  });
});
