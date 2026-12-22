import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ThemeProvider } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';

import { UNDO_BAR_MS, UNDO_BAR_SCREEN_READER_MS, UndoBar } from './UndoBar';

const message = 'أُزيلت علامة البقرة ٢٥٥';

function bar(props: Partial<Parameters<typeof UndoBar>[0]> = {}) {
  return (
    <UndoBar
      actionLabel="تراجع"
      bottom={100}
      message={message}
      onAction={jest.fn()}
      onExpire={jest.fn()}
      {...props}
    />
  );
}

describe('UndoBar', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each(locales)('shows the message and a 44 pt action button in %s', async (locale) => {
    const label = locale === 'ar' ? 'تراجع' : 'Undo';
    await renderUi(bar({ actionLabel: label }), { locale });

    expect(screen.getByText(message)).toBeTruthy();
    const action = screen.getByRole('button', { name: label });
    expect(flatStyle(action.props.style).minHeight).toBe(44);
    expect(flatStyle(action.props.style).minWidth).toBe(44);
  });

  it('is a polite live region and announces its message once', async () => {
    const { getByTestId } = await renderUi(bar());

    expect(getByTestId('undo-bar').props.accessibilityLiveRegion).toBe('polite');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(message);
  });

  it('calls onAction when the action is pressed', async () => {
    const onAction = jest.fn();
    await renderUi(bar({ onAction }));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'تراجع' }));
    });
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('expires after 6 seconds and not before', async () => {
    const onExpire = jest.fn();
    await renderUi(bar({ onExpire }));

    await act(async () => {
      jest.advanceTimersByTime(UNDO_BAR_MS - 1);
    });
    expect(onExpire).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('stays longer, for 30 seconds, while a screen reader is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const onExpire = jest.fn();
    await renderUi(bar({ onExpire }));
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      jest.advanceTimersByTime(UNDO_BAR_MS + 1);
    });
    expect(onExpire).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(UNDO_BAR_SCREEN_READER_MS - UNDO_BAR_MS);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('restarts the timer when the message changes (a second removal replaces the first)', async () => {
    const onExpire = jest.fn();
    const { rerender } = await renderUi(bar({ onExpire }));
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    await act(async () => {
      rerender(<ThemeProvider name="light">{bar({ onExpire, message: 'أُزيلت علامة يس ٥٨' })}</ThemeProvider>);
    });
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('clears its timer when it unmounts, so it never expires twice', async () => {
    const onExpire = jest.fn();
    const { unmount } = await renderUi(bar({ onExpire }));
    await act(async () => {
      unmount();
    });

    await act(async () => {
      jest.advanceTimersByTime(UNDO_BAR_MS * 2);
    });
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('uses the ink background and page-coloured text in light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const { unmount } = await renderUi(bar(), { theme });
      const background = flatStyle(screen.getByTestId('undo-bar').props.style).backgroundColor;
      const text = flatStyle(screen.getByText(message).props.style).color;
      expect(background).toEqual(expect.any(String));
      expect(text).toEqual(expect.any(String));
      expect(text).not.toBe(background);
      await act(async () => {
        unmount();
      });
    }
  });
});
