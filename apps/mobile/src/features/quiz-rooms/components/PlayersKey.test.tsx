import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PlayersKey } from './PlayersKey';

const PLAYERS = [
  { seat: 1, icon: 'crescent' as const, name: 'عمر', isMe: true },
  { seat: 2, icon: 'palm' as const, name: null, isMe: false },
];

describe('PlayersKey', () => {
  it('names each icon and marks the reader', async () => {
    await renderUi(<PlayersKey players={PLAYERS} />);
    expect(screen.getByText('عمر (أنت)')).toBeTruthy();
    expect(screen.getByText('النخلة')).toBeTruthy();
  });

  it('reads English', async () => {
    await renderUi(<PlayersKey players={PLAYERS} />, { locale: 'en' });
    expect(screen.getByText('عمر (you)')).toBeTruthy();
  });
});
