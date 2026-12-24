import { toAnswerMarks, toMemberViews, toRankViews, nameOf } from './view-models';
import type { Room, RoomGame, RoomMember, RoomResults } from './types';

const iconName = (icon: string) => `اسم ${icon}`;

const member = (seat: number, extra: Partial<RoomMember> = {}): RoomMember => ({
  seat,
  icon: 'crescent',
  name: null,
  team: null,
  ready: false,
  online: true,
  score: 0,
  answerMs: 0,
  ...extra,
});

describe('view models', () => {
  it('names a member by the typed name, or by the icon when none was typed', () => {
    expect(nameOf(member(1, { name: 'عمر' }) as RoomMember, iconName)).toBe('عمر');
    expect(nameOf(member(2, { name: '   ' }) as RoomMember, iconName)).toBe('اسم crescent');
  });

  it('marks the host and me in the member views', () => {
    const room = { hostSeat: 2, members: [member(1), member(2)] } as unknown as Room;
    const views = toMemberViews(room, 1);
    expect(views.map((view) => [view.isHost, view.isMe])).toEqual([
      [false, true],
      [true, false],
    ]);
  });

  it('shows every member in seat order with who answered, and who was right once revealed', () => {
    const game = {
      answeredSeats: [3, 1],
      reveal: { rightPosition: 0, answers: [{ seat: 1, position: 0, correct: true, scored: true, answerMs: 1 }, { seat: 3, position: 2, correct: false, scored: false, answerMs: 2 }] },
    } as unknown as RoomGame;
    const marks = toAnswerMarks(game, [member(3), member(1), member(2)]);
    expect(marks.map((mark) => mark.seat)).toEqual([1, 2, 3]);
    expect(marks.map((mark) => [mark.answered, mark.correct])).toEqual([
      [true, true],
      [false, null],
      [true, false],
    ]);
  });

  it('keeps a player who left in the ranking, marked as left', () => {
    const results = { ranking: [{ rank: 1, seat: 4, icon: 'star', name: 'سارة', team: null, score: 3, answerMs: 9 }] } as unknown as RoomResults;
    expect(toRankViews(results, 4, [])[0]).toMatchObject({ left: true, isMe: true });
  });
});
