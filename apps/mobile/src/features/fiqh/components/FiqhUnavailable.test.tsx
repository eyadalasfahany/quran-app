import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { FiqhUnavailable } from './FiqhUnavailable';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

const copy = {
  ar: {
    title: 'مساعد الفقه غير متاح الآن',
    body: 'يعود المساعد حين يُفعَّل على الخادم. أسئلتك السابقة محفوظة.',
    retry: 'حاول مرة أخرى',
  },
  en: {
    title: "The fiqh assistant isn't available now",
    body: 'It comes back when it is turned on again. Your earlier questions are kept.',
    retry: 'Try again',
  },
} as const;

describe('FiqhUnavailable', () => {
  it.each(locales)('shows the title, the body and the retry button in %s', async (locale) => {
    const view = await renderUi(<FiqhUnavailable onRetry={jest.fn()} />, { locale });

    expect(view.getByText(copy[locale].title)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].body)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: copy[locale].retry })).toBeOnTheScreen();
  });

  it('marks the title as a header', async () => {
    const view = await renderUi(<FiqhUnavailable onRetry={jest.fn()} />);

    expect(view.getByRole('header', { name: copy.ar.title })).toBeOnTheScreen();
  });

  it('calls onRetry when the retry button is pressed', async () => {
    const onRetry = jest.fn();
    const view = await renderUi(<FiqhUnavailable onRetry={onRetry} />);

    fireEvent.press(view.getByRole('button', { name: copy.ar.retry }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables the retry button while retrying and takes no presses', async () => {
    const onRetry = jest.fn();
    const view = await renderUi(<FiqhUnavailable onRetry={onRetry} retrying />);
    const button = view.getByRole('button', { name: copy.ar.retry });

    expect(button).toHaveProp('accessibilityState', expect.objectContaining({ disabled: true }));
    fireEvent.press(button);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('keeps the retry button enabled when not retrying', async () => {
    const view = await renderUi(<FiqhUnavailable onRetry={jest.fn()} />);

    expect(view.getByRole('button', { name: copy.ar.retry })).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: false }),
    );
  });
});
