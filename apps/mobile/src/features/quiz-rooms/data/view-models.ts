import { memberDisplayName } from '../copy/member-name';
import type { RoomAnswerMarkView, RoomMemberView, RoomOptionsView, RoomRankView, RoomTeamScoreView } from '../components/types';

import type { Room, RoomGame, RoomMember, RoomOptions, RoomResults } from './types';

/** The name a member is shown by: the typed name, or the icon's name (`iconName` translates the icon). */
export function nameOf(member: Pick<RoomMember, 'name' | 'icon'>, iconName: (icon: RoomMember['icon']) => string): string {
  return memberDisplayName(member.name, iconName(member.icon));
}

/** Members for the lobby's grid and the teams, in seat order, with who is the host and who is me. */
export function toMemberViews(room: Room, mySeat: number | null): RoomMemberView[] {
  return room.members.map((member) => ({
    seat: member.seat,
    icon: member.icon,
    name: member.name,
    team: member.team,
    ready: member.ready,
    online: member.online,
    isHost: member.seat === room.hostSeat,
    isMe: member.seat === mySeat,
  }));
}

/** The answer marks of a question: every member in seat order, whether they have answered, and in the reveal whether right. */
export function toAnswerMarks(game: RoomGame, members: readonly RoomMember[]): RoomAnswerMarkView[] {
  const answers = game.reveal?.answers ?? [];
  return [...members]
    .sort((a, b) => a.seat - b.seat)
    .map((member) => {
      const answer = answers.find((row) => row.seat === member.seat);
      return {
        seat: member.seat,
        icon: member.icon,
        name: member.name,
        team: member.team,
        answered: game.answeredSeats.includes(member.seat),
        correct: answer === undefined ? null : answer.correct,
      };
    });
}

export function toOptionsView(options: RoomOptions): RoomOptionsView {
  return {
    mode: options.mode,
    teams: options.teams,
    seconds: options.seconds,
    questionCount: options.questionCount,
    memberLimit: options.memberLimit,
    categories: options.categories,
    difficulty: options.difficulty,
  };
}

/** The ranking as the rows draw it: `left` for a player who has gone since, shown with the name and icon they had. */
export function toRankViews(results: RoomResults, mySeat: number | null, presentSeats: readonly number[]): RoomRankView[] {
  return results.ranking.map((row) => ({
    rank: row.rank,
    seat: row.seat,
    icon: row.icon,
    name: row.name,
    team: row.team,
    score: row.score,
    answerMs: row.answerMs,
    isMe: row.seat === mySeat,
    left: !presentSeats.includes(row.seat),
  }));
}

export function toTeamScoreViews(results: RoomResults): { green: RoomTeamScoreView; gold: RoomTeamScoreView } | null {
  if (results.teamScores === null) {
    return null;
  }
  return {
    green: { points: results.teamScores.green.points, percent: results.teamScores.green.percent },
    gold: { points: results.teamScores.gold.points, percent: results.teamScores.gold.percent },
  };
}
