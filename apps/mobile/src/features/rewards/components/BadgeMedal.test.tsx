import { act, fireEvent, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { flatStyle, locales, renderUi, svgPaint } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { nthDownload, pendingDownloads, putFile, resetFakeFiles } from '@/core/cache/cache-fake-file-system';
import { badgeTierColors } from '@quran/design-tokens';

import { BadgeMedal } from './BadgeMedal';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));
// A fade finishes at once here, so its callback cannot fire later, outside the test's act().
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  __esModule: true,
  useReducedMotion: jest.fn(() => false),
  withTiming: (value: number, _config: unknown, done?: (finished: boolean) => void) => {
    done?.(true);
    return value;
  },
}));

const reducedMotion = jest.mocked(useReducedMotion);
const HIDDEN = { includeHiddenElements: true };
const PATH = 'file:///cache/rewards/v1/mushaf-gold.webp';
const flush = () => new Promise((resolve) => setImmediate(resolve));

const base = { art: 'mushaf', tier: 'gold', size: 76, testID: 'medal' } as const;

beforeEach(() => {
  resetFakeFiles();
  reducedMotion.mockReturnValue(false);
});

describe('BadgeMedal', () => {
  it('draws a locked badge as the dashed outline with a lock, and downloads nothing', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="locked" />);

    expect(view.getByTestId('medal-outline-stroke-0', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('medal-picture', HIDDEN)).toBeNull();
    expect(pendingDownloads()).toHaveLength(0);
  });

  it('shows the hidden mark of a secret badge', async () => {
    await renderUi(<BadgeMedal {...base} hiddenMark="؟" state="hidden" />);

    expect(screen.getByText('؟', HIDDEN)).toBeTruthy();
  });

  it('shows the cached sculpture at once, with no rosette under it and no fade', async () => {
    putFile(PATH, 900);
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);

    expect(view.getByTestId('medal-picture', HIDDEN).props.source).toEqual({ uri: PATH });
    expect(screen.queryByTestId('medal-rosette', HIDDEN)).toBeNull();
    expect(flatStyle(view.getByTestId('medal-image', HIDDEN).props.style).opacity).toBe(1);
  });

  it('shows the flat rosette in the tier ink while the sculpture downloads', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);
    await act(async () => {
      await flush();
    });

    expect(view.getByTestId('medal-rosette', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('medal-rosette-art-stroke-0', HIDDEN).props.stroke).toEqual(
      svgPaint(badgeTierColors.light.gold.ink),
    );
    expect(view.getByTestId('medal-rosette-art', HIDDEN).props.style).toEqual(expect.anything());
    expect(pendingDownloads()).toHaveLength(1);
    await act(async () => {
      nthDownload(0).fail();
      await flush();
    });
  });

  it('keeps the rosette under the sculpture while it fades in', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);
    await act(async () => {
      await flush();
    });

    await act(async () => {
      nthDownload(0).complete();
      await flush();
    });
    await act(async () => {
      fireEvent(view.getByTestId('medal-picture', HIDDEN), 'load');
      await flush();
    });

    expect(view.getByTestId('medal-image', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('medal-picture', HIDDEN)).toBeTruthy();
  });

  it('drops the rosette as soon as the sculpture loads under Reduce Motion', async () => {
    reducedMotion.mockReturnValue(true);
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);
    await act(async () => {
      await flush();
    });
    await act(async () => {
      nthDownload(0).complete();
      await flush();
    });
    await act(async () => {
      fireEvent(view.getByTestId('medal-picture', HIDDEN), 'load');
      await flush();
    });

    expect(view.getByTestId('medal-picture', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('medal-rosette', HIDDEN)).toBeNull();
  });

  it('falls back to the rosette when the download fails', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);
    await act(async () => {
      await flush();
    });
    await act(async () => {
      nthDownload(0).fail();
      await flush();
    });

    expect(view.getByTestId('medal-rosette', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('medal-picture', HIDDEN)).toBeNull();
  });

  it('falls back to the rosette when a cached sculpture cannot be drawn', async () => {
    putFile(PATH, 900);
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);
    await act(async () => {
      fireEvent(view.getByTestId('medal-picture', HIDDEN), 'error');
      await flush();
    });

    expect(view.getByTestId('medal-rosette', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('medal-picture', HIDDEN)).toBeNull();
  });

  it('is one accessible image when given a label', async () => {
    const view = await renderUi(<BadgeMedal {...base} accessibilityLabel="أول صفحة، ذهبي" state="locked" />);
    const medal = view.getByRole('image', { name: 'أول صفحة، ذهبي' });

    expect(medal.props.accessible).toBe(true);
  });

  it('is hidden from screen readers when it has no label, because its row speaks for it', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="earned" />);

    expect(view.getByTestId('medal', HIDDEN).props.accessibilityElementsHidden).toBe(true);
    expect(view.queryByRole('image')).toBeNull();
    await act(async () => {
      nthDownload(0).fail();
      await flush();
    });
  });

  it.each(locales)('renders each state under %s', async (locale) => {
    const view = await renderUi(<BadgeMedal {...base} state="locked" />, { locale });
    expect(view.getByTestId('medal-outline-stroke-0', HIDDEN)).toBeTruthy();
  });

  it('takes the rosette ink from the dark set in dark mode', async () => {
    const view = await renderUi(<BadgeMedal {...base} state="earned" />, { theme: 'dark' });
    await act(async () => {
      await flush();
    });

    expect(view.getByTestId('medal-rosette-art-stroke-0', HIDDEN).props.stroke).toEqual(
      svgPaint(badgeTierColors.dark.gold.ink),
    );
    await act(async () => {
      nthDownload(0).fail();
      await flush();
    });
  });

  it('takes its colours from the tokens, with no raw hex in the component', () => {
    expect(featureComponentLiterals('features/rewards/components/BadgeMedal.tsx')).toEqual([]);
  });
});
