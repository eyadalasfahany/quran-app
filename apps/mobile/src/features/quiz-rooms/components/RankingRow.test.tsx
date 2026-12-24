import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RankingRow } from './RankingRow';
import type { RoomRankView } from './types';

const ROW: RoomRankView = { rank: 2, seat: 3, icon: 'compass', name: 'سارة', team: null, score: 8, answerMs: 41_000, isMe: false, left: false };

describe('RankingRow', () => {
  it('shows the rank, the name, the time and the score, with one spoken label', async () => {
    await renderUi(<RankingRow row={ROW} iconName="البوصلة" leftLabel="(غادر)" meLabel="(أنت)" secondsLabel="٤١ ثانية" testID="row" />);
    expect(screen.getByText('سارة')).toBeTruthy();
    expect(screen.getByText('٤١ ثانية')).toBeTruthy();
    expect(screen.getByText('٨')).toBeTruthy();
    expect(screen.getByLabelText('٢، سارة، ٤١ ثانية، ٨')).toBeTruthy();
  });

  it('marks the reader’s own row and a player who left', async () => {
    await renderUi(
      <RankingRow row={{ ...ROW, isMe: true, left: true, name: null }} iconName="البوصلة" leftLabel="(غادر)" meLabel="(أنت)" secondsLabel="s" />,
    );
    expect(screen.getByText('البوصلة (أنت) (غادر)')).toBeTruthy();
  });

  it('draws the trophy for first place instead of the number', async () => {
    await renderUi(<RankingRow row={{ ...ROW, rank: 1 }} iconName="البوصلة" leftLabel="" meLabel="" secondsLabel="s" testID="row" />);
    expect(screen.queryByText('١')).toBeNull();
  });

  it('keeps the same row in English', async () => {
    await renderUi(<RankingRow row={ROW} iconName="Compass" leftLabel="(left)" meLabel="(you)" secondsLabel="41 seconds" />, { locale: 'en' });
    expect(screen.getByText('41 seconds')).toBeTruthy();
  });
});
