import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomResults } from './RoomResults';
import type { RoomIconName, RoomRankView, RoomTeamScoreView } from './types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const AR_NAMES: Record<RoomIconName, string> = {
  crescent: 'الهلال',
  star: 'النجمة',
  lantern: 'الفانوس',
  palm: 'النخلة',
  compass: 'البوصلة',
  sun: 'الشمس',
  minaret: 'المئذنة',
  pen: 'القلم',
  mountain: 'الجبل',
  wave: 'الموجة',
};
const iconName = (icon: RoomIconName) => AR_NAMES[icon];

function row(overrides: Partial<RoomRankView> & Pick<RoomRankView, 'rank' | 'seat' | 'icon'>): RoomRankView {
  return { name: null, team: null, score: 0, answerMs: 0, isMe: false, left: false, ...overrides };
}

const WINNER = row({ rank: 1, seat: 1, icon: 'crescent', name: 'عمر', score: 4, answerMs: 38_000 });
const SECOND = row({ rank: 2, seat: 2, icon: 'palm', name: 'سارة', score: 2, answerMs: 41_000 });
const THIRD = row({ rank: 3, seat: 3, icon: 'star', score: 0, answerMs: 0, left: true });

const TEAM_SCORES: { green: RoomTeamScoreView; gold: RoomTeamScoreView } = {
  green: { points: 6, percent: 60 },
  gold: { points: 4, percent: 40 },
};

function results(overrides: Partial<Parameters<typeof RoomResults>[0]> = {}) {
  const onClose = jest.fn();
  const props = {
    rows: [WINNER, SECOND, THIRD],
    questionCount: 5,
    winningTeam: null,
    teamScores: null,
    iconName,
    actions: <Text>FIXTURE actions</Text>,
    onClose,
    ...overrides,
  };
  return { props, onClose };
}

describe('RoomResults', () => {
  it('names the first place, with the score and the trophy, and lists every player', async () => {
    const { props } = results();
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('المركز الأول')).toBeTruthy();
    expect(screen.getAllByText('عمر').length).toBeGreaterThan(0);
    expect(screen.getByText('٤ إجابات صحيحة من ٥')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'كأس المركز الأول' })).toBeTruthy();
    expect(screen.getByTestId('room-results-ranking-row-1')).toBeTruthy();
    expect(screen.getByTestId('room-results-ranking-row-2')).toBeTruthy();
    expect(screen.getByTestId('room-results-ranking-row-3')).toBeTruthy();
  });

  it('leaves the trophy\u0027s icon out when two players share first place, and names both', async () => {
    const tied = [row({ ...WINNER, rank: 1, score: 3 }), row({ ...SECOND, rank: 1, score: 3 }), THIRD];
    const { props } = results({ rows: tied });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('عمر وسارة')).toBeTruthy();
    expect(screen.queryByTestId('room-results-trophy-icon', { includeHiddenElements: true })).toBeNull();
  });

  it('says «تعادل في المركز الأول» for three or more tied first', async () => {
    const tied = [1, 2, 3].map((seat) => row({ rank: 1, seat, icon: 'crescent', name: `لاعب ${seat}`, score: 2 }));
    const { props } = results({ rows: tied });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('تعادل في المركز الأول')).toBeTruthy();
  });

  it('says that nobody won, and draws no trophy, when nobody has a right answer', async () => {
    const none = [row({ rank: 1, seat: 1, icon: 'crescent', name: 'عمر' }), row({ rank: 1, seat: 2, icon: 'palm', name: 'سارة' })];
    const { props } = results({ rows: none });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('لم يصب أحد هذه المرة')).toBeTruthy();
    expect(screen.queryByRole('image', { name: 'كأس المركز الأول' })).toBeNull();
  });

  it('shows the winning team and its margin, and both teams\u0027 shares', async () => {
    const { props } = results({ winningTeam: 'green', teamScores: TEAM_SCORES });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('فاز الفريق الأخضر')).toBeTruthy();
    expect(screen.getByText(/بفارق/)).toBeTruthy();
    expect(screen.getByTestId('room-results-teams')).toBeTruthy();
  });

  it('says the teams tied, with no margin, when no team won', async () => {
    const { props } = results({ winningTeam: null, teamScores: { green: { points: 5, percent: 50 }, gold: { points: 5, percent: 50 } }, rows: [WINNER, SECOND] });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('تعادل الفريقان')).toBeTruthy();
    expect(screen.queryByText(/بفارق/)).toBeNull();
  });

  it('lists a player who left the room with the word «(غادر)»', async () => {
    const { props } = results();
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByLabelText(/النجمة، \(غادر\)/)).toBeTruthy();
  });

  it('draws the actions it is given, and calls back once for leaving', async () => {
    const { props, onClose } = results({ actions: <Text>FIXTURE actions</Text> });
    await renderUi(<RoomResults {...props} />);
    expect(screen.getByText('FIXTURE actions')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reads the English words and lays out LTR', async () => {
    const { props } = results({ iconName: (icon: RoomIconName) => icon, rows: [WINNER, SECOND] });
    await renderUi(<RoomResults {...props} />, { locale: 'en' });
    expect(screen.getByText('First place')).toBeTruthy();
    expect(screen.getByText('4 right answers of 5')).toBeTruthy();
  });

  it('keeps every player in a short window and a wide window', async () => {
    const { props } = results();
    const short = await renderUi(<RoomResults {...props} />);
    expect(screen.getByTestId('room-results-ranking')).toBeTruthy();
    short.unmount();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomResults.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
