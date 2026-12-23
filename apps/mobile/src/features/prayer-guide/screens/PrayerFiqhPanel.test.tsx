import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PrayerFiqhPanel } from './PrayerFiqhPanel';

let mockReady = true;
let mockHasContent = true;

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
  useContentDb: () => ({ error: null, ready: mockReady }),
}));

jest.mock('../data/usePrayerFiqhContent', () => ({
  usePrayerFiqhContent: (fallback: unknown, read: (db: unknown) => unknown) => read({}),
}));

jest.mock('../data/prayerFiqhRepository', () => ({
  hasPrayerFiqhContent: () => mockHasContent,
  listPrayerFiqhTopics: () => [{ slug: 'fixture-topic-1', position: 1, title: 'FIXTURE topic', summary: null }],
  getPrayerFiqhTopicWithItems: () => null,
}));

describe('PrayerFiqhPanel', () => {
  beforeEach(() => {
    mockReady = true;
    mockHasContent = true;
  });

  it('lists topics when content is available', async () => {
    await renderUi(<PrayerFiqhPanel />);
    expect(screen.getByTestId('prayer-fiqh-panel')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'FIXTURE topic' })).toBeOnTheScreen();
  });

  it('shows the unavailable state when the pack is not installed', async () => {
    mockHasContent = false;
    await renderUi(<PrayerFiqhPanel />);
    expect(screen.getByTestId('prayer-fiqh-unavailable')).toBeOnTheScreen();
  });

  it('does not claim the pack is missing while content.db is still opening', async () => {
    mockReady = false;
    await renderUi(<PrayerFiqhPanel />);
    expect(screen.getByTestId('prayer-fiqh-panel')).toBeOnTheScreen();
    expect(screen.queryByTestId('prayer-fiqh-unavailable')).toBeNull();
  });
});
