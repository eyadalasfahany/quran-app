import { waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { ShownRiwayahVerse } from '@/features/reader/riwayah-verse';
import { useRiwayahVerse } from '@/features/reader/riwayah-verse';

import { HomeRiwayahVerse } from './HomeRiwayahVerse';

jest.mock('@/features/reader/riwayah-verse', () => ({ useRiwayahVerse: jest.fn() }));

// FIXTURE placeholder text, not Quran text.
const verse: ShownRiwayahVerse = {
  face: 'KFGQPCWarsh',
  group: { ayahs: [], hafsFirst: 1, hafsLast: 2 },
  hafsAyah: 1,
  hafsNumbers: [1, 2],
  numberLabel: '١',
  numbers: [1],
  plainText: 'FIXTURE text 1',
  riwayahKey: 'warsh',
  text: 'FIXTURE text 1 ﴿FIXTURE﴾',
};

function probe(verseOrNull: ShownRiwayahVerse | null) {
  return jest.fn((value: ShownRiwayahVerse | null) => <Text testID="probe">{value === null ? 'hafs' : value.face}</Text>);
}

describe('HomeRiwayahVerse', () => {
  beforeEach(() => {
    jest.mocked(useRiwayahVerse).mockReset();
    jest.mocked(useRiwayahVerse).mockReturnValue(verse);
  });

  it('gives null and reads nothing for Hafs', async () => {
    const children = probe(null);
    const view = await renderUi(
      <HomeRiwayahVerse ayah={1} shown="hafs" surah={1}>
        {children}
      </HomeRiwayahVerse>,
    );
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('hafs'));
    expect(useRiwayahVerse).not.toHaveBeenCalled();
  });

  it('gives null on the first render, then the riwayah verse after the first frame', async () => {
    const children = probe(verse);
    const view = await renderUi(
      <HomeRiwayahVerse ayah={2} shown="warsh" surah={2}>
        {children}
      </HomeRiwayahVerse>,
    );
    expect(children).toHaveBeenNthCalledWith(1, null);
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('KFGQPCWarsh'));
    expect(useRiwayahVerse).toHaveBeenLastCalledWith(2, 2, 'warsh');
  });

  it('gives null when the riwayah verse is not available (Hafs is drawn)', async () => {
    jest.mocked(useRiwayahVerse).mockReturnValue(null);
    const children = probe(null);
    const view = await renderUi(
      <HomeRiwayahVerse ayah={1} shown="warsh" surah={1}>
        {children}
      </HomeRiwayahVerse>,
    );
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('hafs'));
  });
});
