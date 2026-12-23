import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { fixtureBadge } from '../screens/__fixtures__/view-fixtures';

import { NearestBadgeRow } from './NearestBadgeRow';

const locked = fixtureBadge('surah.3', 'surah', 'locked');
const started = { ...locked, progress: { value: 4, target: 10, earned: false } };
const zero = { ...locked, progress: { value: 0, target: 10, earned: false } };

const base = {
  onOpen: jest.fn(),
  title: 'FIXTURE title',
  description: 'FIXTURE description',
  progress: '٤ من ١٠',
  count: '٤ من ١٠',
};

describe('NearestBadgeRow', () => {
  it('shows the title, the progress and its bar, with a chevron, and labels both for screen readers', async () => {
    const onOpen = jest.fn();
    const screen = await renderUi(<NearestBadgeRow {...base} onOpen={onOpen} view={started} />);
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
    expect(screen.getByText('٤ من ١٠')).toBeTruthy();
    expect(screen.getByTestId('nearest-bar-surah.3')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'FIXTURE title، ٤ من ١٠' }));
    expect(onOpen).toHaveBeenCalledWith('surah.3');
  });

  it('at zero progress shows the description and the count at the end edge, with no bar and no chevron', async () => {
    const screen = await renderUi(<NearestBadgeRow {...base} count="٠ من ١" progress="قرأت ٠ من صفحة واحدة" view={zero} />);
    expect(screen.getByText('FIXTURE description')).toBeTruthy();
    expect(screen.getByTestId('nearest-count-surah.3').props.children).toBe('٠ من ١');
    expect(screen.queryByTestId('nearest-bar-surah.3')).toBeNull();
    expect(screen.queryByTestId('nearest-chevron')).toBeNull();
  });

  it('shows the title of an unearned surah badge in its label, even before the first step', async () => {
    const screen = await renderUi(<NearestBadgeRow {...base} count="٠ من ١" progress="قرأت ٠ من صفحة واحدة" view={zero} />);
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'FIXTURE title، قرأت ٠ من صفحة واحدة' })).toBeTruthy();
  });

  it('renders in English with the English separator', async () => {
    const screen = await renderUi(<NearestBadgeRow {...base} progress="4 of 10" view={started} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'FIXTURE title, 4 of 10' })).toBeTruthy();
  });
});
