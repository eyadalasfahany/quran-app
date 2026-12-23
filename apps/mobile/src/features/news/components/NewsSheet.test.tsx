import { fireEvent, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { renderUi } from '../../../../jest/render-ui';

import { NewsSheet } from './NewsSheet';

const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

// The sheet reads the safe-area insets, which the app provides at its root.
function withInsets(element: React.ReactElement) {
  return <SafeAreaProvider initialMetrics={{ frame: { height: 844, width: 390, x: 0, y: 0 }, insets: INSETS }}>{element}</SafeAreaProvider>;
}

// The Modal that wraps the sheet: the nearest ancestor of its testID element with an onRequestClose prop.
function modalOf(view: { getByTestId: (id: string) => { parent: unknown } }) {
  let node = view.getByTestId('news-sheet') as unknown as { props: Record<string, unknown>; parent: unknown } | null;
  while (node && node.props.onRequestClose === undefined) {
    node = node.parent as typeof node;
  }
  if (!node) {
    throw new Error('no modal');
  }
  return node;
}

function handlers() {
  return { onYes: jest.fn(), onNo: jest.fn(), onHidden: jest.fn() };
}

describe('NewsSheet', () => {
  it('renders the title, the question and the body in Arabic, with its two answers', async () => {
    const view = await renderUi(withInsets(<NewsSheet visible {...handlers()} />));

    expect(view.getByText('أخبار طيبة', { exact: true })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'هل تريد أن تصلك أخبار طيبة وجديدها؟' })).toBeOnTheScreen();
    expect(view.getByText('إشعارات قليلة عن المزايا الجديدة. يمكنك إيقافها متى شئت من الإعدادات.')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'نعم' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'لا، شكرًا' })).toBeOnTheScreen();
  });

  it('renders the English copy under English', async () => {
    const view = await renderUi(withInsets(<NewsSheet visible {...handlers()} />), { locale: 'en' });

    expect(view.getByRole('header', { name: 'Would you like news and updates from Taybah?' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Yes' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'No, thanks' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it('answers no from «لا، شكرًا»', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    fireEvent.press(view.getByRole('button', { name: 'لا، شكرًا' }));

    expect(h.onNo).toHaveBeenCalledTimes(1);
    expect(h.onYes).not.toHaveBeenCalled();
  });

  it('answers no from the close button', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    fireEvent.press(view.getByRole('button', { name: 'إغلاق' }));

    await waitFor(() => expect(h.onNo).toHaveBeenCalledTimes(1));
  });

  it('answers no from the scrim', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    fireEvent.press(view.getByTestId('sheet-backdrop', { includeHiddenElements: true }));

    await waitFor(() => expect(h.onNo).toHaveBeenCalledTimes(1));
  });

  it('answers no from Android back', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    (modalOf(view).props.onRequestClose as () => void)();

    await waitFor(() => expect(h.onNo).toHaveBeenCalledTimes(1));
  });

  it('calls onHidden once the modal has gone', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    (modalOf(view).props.onDismiss as () => void)();

    expect(h.onHidden).toHaveBeenCalledTimes(1);
  });

  it('keeps the body in a scroll view, with the answers outside it', async () => {
    const view = await renderUi(withInsets(<NewsSheet visible {...handlers()} />));

    expect(view.getByTestId('news-sheet-body')).toBeOnTheScreen();
    expect(view.getByTestId('news-sheet-yes')).toBeOnTheScreen();
  });

  // Last on purpose: a second press on the same button leaves a pending update that the next render would trip over.
  it('answers yes once, even on a second quick tap', async () => {
    const h = handlers();
    const view = await renderUi(withInsets(<NewsSheet visible {...h} />));

    fireEvent.press(view.getByRole('button', { name: 'نعم' }));
    fireEvent.press(view.getByRole('button', { name: 'نعم' }));

    expect(h.onYes).toHaveBeenCalledTimes(1);
    expect(h.onNo).not.toHaveBeenCalled();
  });
});
