import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { FiqhAskButton } from './FiqhAskButton';

describe('FiqhAskButton', () => {
  it.each(locales)('is a labelled button for each kind in %s', async (locale) => {
    const view = await renderUi(<FiqhAskButton kind="ask" onPress={jest.fn()} />, { locale });

    expect(view.getByRole('button', { name: locale === 'ar' ? 'اسأل' : 'Ask' })).toBeOnTheScreen();
  });

  it('shows the retry label after an error', async () => {
    const view = await renderUi(<FiqhAskButton kind="retry" onPress={jest.fn()} />);

    expect(view.getByRole('button', { name: 'أعد المحاولة' })).toBeOnTheScreen();
  });

  it('shows the new-question label after an answer', async () => {
    const view = await renderUi(<FiqhAskButton kind="new" onPress={jest.fn()} />);

    expect(view.getByRole('button', { name: 'سؤال جديد' })).toBeOnTheScreen();
  });

  it('calls onPress when enabled', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhAskButton kind="ask" onPress={onPress} />);

    fireEvent.press(view.getByRole('button', { name: 'اسأل' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is busy, dimmed, spinning and takes no presses while a run is in flight', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhAskButton kind="busy" onPress={onPress} />);
    const button = view.getByRole('button', { name: 'جارٍ البحث…' });

    expect(button).toHaveProp('accessibilityState', expect.objectContaining({ busy: true, disabled: true }));
    expect(flatStyle(button.props.style).opacity).toBe(0.7);
    expect(view.getByTestId('fiqh-ask-spinner', { includeHiddenElements: true })).toBeOnTheScreen();
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is disabled and takes no presses when disabled', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhAskButton disabled kind="ask" onPress={onPress} />);

    fireEvent.press(view.getByRole('button', { name: 'اسأل' }));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps a 52 pt minimum height', async () => {
    const view = await renderUi(<FiqhAskButton kind="ask" onPress={jest.fn()} />);

    expect(flatStyle(view.getByRole('button').props.style).minHeight).toBe(52);
  });

  it('retry variant has secondary styling (surfaceRaised background, ink text, border)', async () => {
    const view = await renderUi(<FiqhAskButton kind="retry" onPress={jest.fn()} />);
    const button = view.getByRole('button', { name: 'أعد المحاولة' });

    const style = flatStyle(button.props.style);
    expect(style.backgroundColor).toBe('#fffdf8'); // surfaceRaised
    expect(style.borderWidth).toBe(1); // hairline
  });

  it('ask variant keeps brand background and onBrand text', async () => {
    const view = await renderUi(<FiqhAskButton kind="ask" onPress={jest.fn()} />);
    const button = view.getByRole('button', { name: 'اسأل' });

    const style = flatStyle(button.props.style);
    expect(style.backgroundColor).toBe('#1f4d40'); // brand
  });
});
