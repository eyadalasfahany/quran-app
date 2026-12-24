import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { RoomWinner } from './RoomWinner';
import type { RoomIconName, RoomRankView, RoomTeamScoreView } from './types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

// The app's own text is passed in; this placeholder stands in for it («نص تجريبي ١ — ليس آية»), never a Quran text.
const DUA_PLACEHOLDER = 'نص تجريبي ١ — ليس آية';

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

const ME = row({ rank: 1, seat: 1, icon: 'crescent', name: 'عمر', score: 4, answerMs: 38_000, isMe: true });
const SECOND = row({ rank: 2, seat: 2, icon: 'palm', name: 'سارة', score: 2, answerMs: 41_000 });
const THIRD = row({ rank: 3, seat: 3, icon: 'star', score: 1, answerMs: 50_000, left: true });
const ROWS = [ME, SECOND, THIRD];

const TEAM_SCORES: { green: RoomTeamScoreView; gold: RoomTeamScoreView } = {
  green: { points: 6, percent: 60 },
  gold: { points: 4, percent: 40 },
};

function winner(overrides: Partial<Parameters<typeof RoomWinner>[0]> = {}) {
  const onClose = jest.fn();
  const props = {
    me: ME,
    rows: ROWS,
    questionCount: 5,
    winningTeam: null,
    teamScores: null,
    duaAyah: DUA_PLACEHOLDER,
    iconName,
    actions: <Text>FIXTURE actions</Text>,
    onClose,
    ...overrides,
  };
  return { props, onClose };
}

afterEach(() => {
  resetWindowSize();
});

describe('RoomWinner', () => {
  it('congratulates the winner by name and place, with the score, the trophy and the whole ranking', async () => {
    const { props } = winner();
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByRole('header', { name: 'مبارك!' })).toBeTruthy();
    expect(screen.getByTestId('room-winner-name')).toHaveTextContent('عمر · المركز الأول');
    expect(screen.getByText('٤ إجابات صحيحة من ٥')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'كأس المركز الأول' })).toBeTruthy();
    expect(screen.getByTestId('room-winner-trophy-icon', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('room-winner-ranking-row-1')).toBeTruthy();
    expect(screen.getByTestId('room-winner-ranking-row-2')).toBeTruthy();
    expect(screen.getByTestId('room-winner-ranking-row-3')).toBeTruthy();
  });

  it('uses the icon name for a winner with no typed name', async () => {
    const nameless = { ...ME, name: null };
    const { props } = winner({ me: nameless, rows: [nameless, SECOND] });
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByTestId('room-winner-name')).toHaveTextContent('الهلال · المركز الأول');
  });

  it('shows the winning team in a teams game, with the two teams\u0027 shares', async () => {
    const { props } = winner({ winningTeam: 'gold', teamScores: TEAM_SCORES });
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByTestId('room-winner-name')).toHaveTextContent('فاز الفريق الذهبي');
    expect(screen.getByTestId('room-winner-teams')).toBeTruthy();
  });

  it('leaves the team shares out of a solo game', async () => {
    const { props } = winner({ teamScores: null });
    await renderUi(<RoomWinner {...props} />);
    expect(screen.queryByTestId('room-winner-teams', { includeHiddenElements: true })).toBeNull();
  });

  it('shows the dua card with the text it is given and its reference', async () => {
    const { props } = winner();
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByTestId('room-winner-dua')).toBeTruthy();
    expect(screen.getByText(`﴿${DUA_PLACEHOLDER}﴾`)).toBeTruthy();
    expect(screen.getByText('طه · ١١٤')).toBeTruthy();
  });

  it('leaves the dua card out when there is no ayah text', async () => {
    const { props } = winner({ duaAyah: null });
    await renderUi(<RoomWinner {...props} />);
    expect(screen.queryByTestId('room-winner-dua', { includeHiddenElements: true })).toBeNull();
  });

  it('draws the actions it is given and calls back once for leaving', async () => {
    const { props, onClose } = winner();
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByText('FIXTURE actions')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reads the English words and lays out LTR', async () => {
    const { props } = winner({ iconName: (icon: RoomIconName) => icon, duaAyah: null });
    await renderUi(<RoomWinner {...props} />, { locale: 'en' });
    expect(screen.getByRole('header', { name: 'Congratulations!' })).toBeTruthy();
    expect(screen.getByTestId('room-winner-name')).toHaveTextContent('عمر · First place');
  });

  it('keeps the whole ranking in a short window and in a wide window', async () => {
    const { props } = winner();
    setWindowSize(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height);
    const short = await renderUi(<RoomWinner {...props} />);
    expect(screen.getByTestId('room-winner-ranking-row-3')).toBeTruthy();
    short.unmount();

    setWindowSize(1024, 1366);
    await renderUi(<RoomWinner {...props} />);
    expect(screen.getByTestId('room-winner-ranking-row-3')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomWinner.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
