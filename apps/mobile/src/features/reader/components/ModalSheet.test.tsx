import { act, fireEvent, screen } from '@testing-library/react-native';
import { Keyboard, Platform, Pressable, Text } from 'react-native';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { ThemeProvider } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { ModalSheet } from './ModalSheet';
import { useSheet } from './sheet-context';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

const HIDDEN = { includeHiddenElements: true } as const;

/** Lets the slide run to its end. */
async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
}

function Detent() {
  return <Text testID="detent">{useSheet()?.detent}</Text>;
}

function sheet(props: Partial<Parameters<typeof ModalSheet>[0]> = {}) {
  return (
    <ModalSheet onClose={jest.fn()} testID="s" visible {...props}>
      {props.children ?? <Detent />}
    </ModalSheet>
  );
}

describe('ModalSheet', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    resetWindowSize();
  });

  // No router is mocked here: the sheet must work at the app's root, outside any screen.
  it.each(locales)('opens at half, with a grabber, and keeps the header and footer outside the scrolling body (%s)', async (locale) => {
    await renderUi(sheet({ footer: <Text>footer</Text>, header: <Text>header</Text> }), { locale });

    expect(screen.getByTestId('detent')).toHaveTextContent('mid');
    expect(screen.getByTestId('s-grabber', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('s-body')).not.toHaveTextContent(/header|footer/);
    expect(screen.getByTestId('s-footer')).toHaveTextContent('footer');
    expect(screen.getByText('header')).toBeOnTheScreen();
  });

  it('opens at full when asked, and in a short window', async () => {
    const full = await renderUi(sheet({ initialDetent: 'full' }));
    expect(screen.getByTestId('detent')).toHaveTextContent('full');
    await full.unmount();

    setWindowSize(844, 390);
    await renderUi(sheet());
    expect(screen.getByTestId('detent')).toHaveTextContent('full');
  });

  it('is a centred card as wide as the content column on an iPad (ADR 0146)', async () => {
    setWindowSize(1024, 1366);
    await renderUi(sheet());

    expect(flatStyle(screen.getByTestId('s').props.style)).toMatchObject({ start: (1024 - 720) / 2, width: 720 });
  });

  it('rises to full when a field brings up the keyboard', async () => {
    let shown: (() => void) | undefined;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: () => void) => {
      if (name === 'keyboardDidShow') {
        shown = listener;
      }
      return { remove: jest.fn() };
    }) as never);
    await renderUi(sheet());

    await act(async () => shown?.());

    expect(screen.getByTestId('detent')).toHaveTextContent('full');
  });

  it('slides away from the scrim and from Android back, then reports it once', async () => {
    const onClose = jest.fn();
    await renderUi(sheet({ onClose }));
    await settle();

    await fireEvent.press(screen.getByTestId('sheet-backdrop', HIDDEN));
    await fireEvent(screen.getByTestId('s-modal'), 'requestClose');
    expect(onClose).not.toHaveBeenCalled();
    await settle();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('runs a choice in place of onClose once the sheet has left', async () => {
    const onClose = jest.fn();
    // The choice may push a screen, which freezes iOS while the modal is still up.
    const onPick = jest.fn(() => expect(screen.queryByTestId('s-modal', HIDDEN)).toBeNull());
    await renderUi(
      sheet({
        children: ({ closeThen }) => (
          <Pressable accessibilityRole="button" onPress={() => closeThen(onPick)} testID="pick">
            <Text>pick</Text>
          </Pressable>
        ),
        onClose,
      }),
    );
    await settle();

    await fireEvent.press(screen.getByTestId('pick'));
    expect(onPick).not.toHaveBeenCalled();
    await settle();

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('slides away when the parent hides it, without onClose, and says when it has gone', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const onClose = jest.fn();
    const onHidden = jest.fn();
    const view = await renderUi(sheet({ onClose, onHidden }));
    await settle();

    await view.rerender(<ThemeProvider name="light">{sheet({ onClose, onHidden, visible: false })}</ThemeProvider>);
    expect(screen.getByTestId('s')).toBeTruthy();
    expect(onHidden).not.toHaveBeenCalled();
    await settle();

    expect(screen.queryByTestId('s')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it('opens again after the parent showed it while it was sliding away', async () => {
    const onClose = jest.fn();
    const view = await renderUi(sheet({ onClose }));
    await settle();

    await view.rerender(<ThemeProvider name="light">{sheet({ onClose, visible: false })}</ThemeProvider>);
    await view.rerender(<ThemeProvider name="light">{sheet({ onClose })}</ThemeProvider>);
    await settle();

    expect(screen.getByTestId('detent')).toHaveTextContent('mid');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps every orientation and has no raw colour literals', async () => {
    await renderUi(sheet());
    expect(screen.getByTestId('s-modal').props.supportedOrientations).toEqual(MODAL_ORIENTATIONS);
    expect(rawColorLiteralsInFeature('src/features/reader/components/ModalSheet.tsx')).toEqual([]);
  });
});
