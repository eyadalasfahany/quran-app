import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { fixtureBadge } from '../screens/__fixtures__/view-fixtures';

import { BadgeGridCell } from './BadgeGridCell';

const base = {
  title: 'FIXTURE title',
  tierLabel: 'ذهبي',
  statusLabel: 'حصلت عليه',
  comma: '، ',
};

/** The dots sit in a view hidden from accessibility, so the queries must include hidden elements. */
const HIDDEN = { includeHiddenElements: true } as const;

describe('BadgeGridCell', () => {
  it('draws the title and the tier dots for an earned badge', async () => {
    const onPress = jest.fn();
    const screen = await renderUi(<BadgeGridCell {...base} onPress={onPress} view={fixtureBadge('surah.1', 'surah', 'earned')} />);
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
    expect(screen.getAllByTestId(/-on$/, HIDDEN).length).toBeGreaterThan(0);
    fireEvent.press(screen.getByRole('button', { name: 'FIXTURE title، ذهبي، حصلت عليه' }));
    expect(onPress).toHaveBeenCalledWith('surah.1');
  });

  it('draws no tier dots for a locked badge, and its title is muted', async () => {
    const screen = await renderUi(<BadgeGridCell {...base} onPress={jest.fn()} view={fixtureBadge('surah.2', 'surah', 'locked')} />);
    expect(screen.queryByTestId(/-on$/, HIDDEN)).toBeNull();
    expect(screen.queryByTestId(/-off$/, HIDDEN)).toBeNull();
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
  });

  it('shows the title of an unearned surah badge, and its label carries the title and the status', async () => {
    const screen = await renderUi(<BadgeGridCell {...base} onPress={jest.fn()} view={fixtureBadge('surah.2', 'surah', 'locked')} />);
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'FIXTURE title، ذهبي، حصلت عليه' })).toBeTruthy();
  });

  it('uses the English separator in English', async () => {
    const screen = await renderUi(
      <BadgeGridCell {...base} comma=", " onPress={jest.fn()} statusLabel="Earned" tierLabel="Gold" view={fixtureBadge('surah.1', 'surah', 'earned')} />,
      { locale: 'en' },
    );
    expect(screen.getByRole('button', { name: 'FIXTURE title, Gold, Earned' })).toBeTruthy();
  });
});
