import { goneReasonOf, inlineFailureKey } from './failure-copy';

describe('goneReasonOf', () => {
  it.each([
    ['quiz_room_not_found', 'notFound'],
    ['quiz_room_full', 'full'],
    ['quiz_room_playing', 'playing'],
    ['quiz_room_removed', 'removed'],
    ['too_many_requests', 'tooManyTries'],
  ] as const)('maps %s to the notice «%s»', (failure, reason) => {
    expect(goneReasonOf(failure)).toBe(reason);
  });

  it('leaves the connection and passing faults to an inline line with a retry', () => {
    expect(goneReasonOf('offline')).toBeNull();
    expect(goneReasonOf('unknown')).toBeNull();
    expect(goneReasonOf('quiz_rooms_busy')).toBeNull();
    expect(inlineFailureKey('offline')).toBe('quizRooms.error.offline');
    expect(inlineFailureKey('already-in-room')).toBe('quizRooms.error.alreadyInRoom');
  });
});
