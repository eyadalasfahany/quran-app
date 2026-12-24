import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RankingList } from './RankingList';
import type { RoomRankView } from './types';

const ROWS: RoomRankView[] = [
  { rank: 1, seat: 1, icon: 'crescent', name: 'مريم', team: null, score: 9, answerMs: 38_000, isMe: true, left: false },
  { rank: 2, seat: 2, icon: 'star', name: null, team: null, score: 8, answerMs: 41_000, isMe: false, left: false },
];

describe('RankingList', () => {
  it('lists every player from first to last, each on its own row', async () => {
    await renderUi(<RankingList iconName={() => 'النجمة'} rows={ROWS} testID="list" />);
    expect(screen.getByTestId('list-row-1')).toBeTruthy();
    expect(screen.getByTestId('list-row-2')).toBeTruthy();
    expect(screen.getByText('النجمة')).toBeTruthy();
  });
});
