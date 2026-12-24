/**
 * The view types the room components take as props. They are presentational: the data layer's room types satisfy these
 * structurally, and nothing here reads the store, the network or the clock.
 */

export const ROOM_ICON_NAMES = [
  'crescent',
  'star',
  'lantern',
  'palm',
  'compass',
  'sun',
  'minaret',
  'pen',
  'mountain',
  'wave',
] as const;

export type RoomIconName = (typeof ROOM_ICON_NAMES)[number];

export type RoomTeamName = 'green' | 'gold';

export type RoomMemberView = {
  seat: number;
  icon: RoomIconName;
  /** The typed name, or null: the icon's name is shown then. */
  name: string | null;
  team: RoomTeamName | null;
  ready: boolean;
  online: boolean;
  isHost: boolean;
  isMe: boolean;
};

export type RoomModeName = 'timed' | 'fastest';
export type RoomSecondsValue = 10 | 15 | 20 | 30;
export type RoomQuestionCountValue = 5 | 10 | 20;
export type RoomDifficultyName = 'mixed' | 'easy' | 'medium' | 'hard';
export type RoomVisibilityName = 'private' | 'public';

export type RoomOptionsView = {
  mode: RoomModeName;
  teams: boolean;
  seconds: RoomSecondsValue;
  questionCount: RoomQuestionCountValue;
  memberLimit: number;
  /** Category slugs; empty means all. */
  categories: readonly string[];
  difficulty: RoomDifficultyName;
};

export type RoomCategoryView = {
  slug: string;
  name: string;
};

export type RoomPublicRowView = {
  id: string;
  /** The host's icon, which names the room. */
  icon: RoomIconName;
  /** The room's name: the host's icon name, as «غرفة الهلال». */
  title: string;
  memberCount: number;
  memberLimit: number;
  options: RoomOptionsView;
};

export type RoomRankView = {
  rank: number;
  seat: number;
  icon: RoomIconName;
  name: string | null;
  team: RoomTeamName | null;
  score: number;
  answerMs: number;
  isMe: boolean;
  /** Left the room before the end: shown with the name and icon they had. */
  left: boolean;
};

export type RoomTeamScoreView = {
  points: number;
  percent: number;
};

export type RoomQuestionOptionView = {
  position: number;
  text: string;
};

/** The state of one option for this reader, computed by the screen. */
export type RoomOptionStateName = 'idle' | 'selected' | 'right' | 'wrong';

export type RoomAnswerMarkView = {
  seat: number;
  icon: RoomIconName;
  name: string | null;
  team: RoomTeamName | null;
  /** The member's answer, once they have one (no position is shown before the reveal). */
  answered: boolean;
  correct: boolean | null;
};
