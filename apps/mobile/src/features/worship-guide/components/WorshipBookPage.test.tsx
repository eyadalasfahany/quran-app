import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { WorshipBookPage } from './WorshipBookPage';

const mockCached = jest.fn<string | null, [string, number]>();
const mockEnsure = jest.fn<Promise<string>, [string, number]>();

jest.mock('../data/bookPages', () => ({
  cachedBookPage: (...args: [string, number]) => mockCached(...args),
  ensureBookPage: (...args: [string, number]) => mockEnsure(...args),
}));

// The zoom itself is tested in ZoomablePage.test; here the page only shows what it was given.
jest.mock('./ZoomablePage', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ZoomablePage: ({ label, resetKey, uri }: { label: string; resetKey: string | number; uri: string }) => (
      <Text testID="fixture-zoomable">{`${label}|${String(resetKey)}|${uri}`}</Text>
    ),
  };
});

const props = { bookId: 'khatwa', height: 500, onZoomChange: jest.fn(), page: 3, total: 35, width: 360 };

beforeEach(() => {
  mockCached.mockReset();
  mockEnsure.mockReset();
  mockCached.mockReturnValue(null);
});

describe('WorshipBookPage', () => {
  it('shows the zoomable page once it is on the device, labelled with its number of the total', async () => {
    mockCached.mockReturnValue('file:///fixture/khatwa/03.webp');
    await renderUi(<WorshipBookPage {...props} active />);

    expect(screen.getByTestId('fixture-zoomable').props.children).toBe('صفحة ٣ من ٣٥|3|file:///fixture/khatwa/03.webp');
  });

  it('shows a spinner while the page downloads', async () => {
    mockEnsure.mockReturnValue(new Promise(() => undefined));
    await renderUi(<WorshipBookPage {...props} active />);

    expect(screen.getByTestId('worship-book-page-loading')).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'صفحة ٣ من ٣٥' })).toBeOnTheScreen();
  });

  it('says the page shows when online, and retries the download when asked', async () => {
    mockEnsure.mockRejectedValueOnce(new Error('FIXTURE offline')).mockResolvedValueOnce('file:///fixture/khatwa/03.webp');
    const view = await renderUi(<WorshipBookPage {...props} active />);

    await act(async () => undefined);
    expect(screen.getByText('تظهر الصفحة عند الاتصال بالإنترنت.')).toBeOnTheScreen();

    mockCached.mockReturnValue(null);
    await act(async () => {
      await fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));
    });
    expect(mockEnsure).toHaveBeenCalledTimes(2);
    expect(await screen.findByTestId('fixture-zoomable')).toHaveProp('children', 'صفحة ٣ من ٣٥|3|file:///fixture/khatwa/03.webp');
  });

  it('goes back to fitted when the page is not the one on screen', async () => {
    mockCached.mockReturnValue('file:///fixture/khatwa/03.webp');
    await renderUi(<WorshipBookPage {...props} active={false} />);

    expect(screen.getByTestId('fixture-zoomable').props.children).toBe('صفحة ٣ من ٣٥|3-away|file:///fixture/khatwa/03.webp');
  });

  it('reads its label and its offline text in English', async () => {
    mockEnsure.mockRejectedValueOnce(new Error('FIXTURE offline'));
    await renderUi(<WorshipBookPage {...props} active />, { locale: 'en' });

    await act(async () => undefined);
    expect(screen.getByText('The page shows when you are online.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  it('keeps the offline text and the retry button reachable, not hidden inside one image', async () => {
    mockEnsure.mockRejectedValueOnce(new Error('FIXTURE offline'));
    await renderUi(<WorshipBookPage {...props} active />);

    await act(async () => undefined);
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByRole('button', { name: 'أعد المحاولة' })).toBeOnTheScreen();
    expect(screen.getByText('تظهر الصفحة عند الاتصال بالإنترنت.')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookPage.tsx')).toEqual([]);
  });
});
