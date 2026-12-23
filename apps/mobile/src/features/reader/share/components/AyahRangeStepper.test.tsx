import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';

import { AyahRangeStepper } from './AyahRangeStepper';

const names = {
  ar: { label: 'من', name: 'من الآية', decrease: 'من الآية السابقة', increase: 'من الآية التالية' },
  en: { label: 'From', name: 'From ayah', decrease: 'Previous From ayah', increase: 'Next From ayah' },
} as const;

describe('AyahRangeStepper', () => {
  it('shows the value in Arabic digits in Arabic', async () => {
    const view = await renderUi(<AyahRangeStepper label="من" name="من الآية" onDecrease={() => undefined} onIncrease={() => undefined} value={13} />, {
      locale: 'ar',
    });

    expect(view.getByTestId('ayah-range-stepper-value').props.children).toBe('١٣');
  });

  it('shows the value in Latin digits in English', async () => {
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onDecrease={() => undefined} onIncrease={() => undefined} value={13} />, {
      locale: 'en',
    });

    expect(view.getByTestId('ayah-range-stepper-value').props.children).toBe('13');
  });

  it.each(locales)('labels the buttons with the name in %s', async (locale) => {
    const view = await renderUi(
      <AyahRangeStepper
        label={names[locale].label}
        name={names[locale].name}
        onDecrease={() => undefined}
        onIncrease={() => undefined}
        value={1}
      />,
      { locale },
    );

    expect(view.getByRole('button', { name: names[locale].decrease })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: names[locale].increase })).toBeOnTheScreen();
    expect(view.getByText(names[locale].label)).toBeOnTheScreen();
  });

  it('calls onDecrease and onIncrease when their buttons are pressed', async () => {
    const onDecrease = jest.fn();
    const onIncrease = jest.fn();
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onDecrease={onDecrease} onIncrease={onIncrease} value={4} />, {
      locale: 'en',
    });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Previous From ayah' }));
    });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next From ayah' }));
    });

    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onIncrease).toHaveBeenCalledTimes(1);
  });

  it('disables a button with no callback, and it does not call anything when pressed', async () => {
    const onIncrease = jest.fn();
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onIncrease={onIncrease} value={1} />, { locale: 'en' });

    const decrease = view.getByRole('button', { name: 'Previous From ayah' });
    expect(decrease.props.accessibilityState).toEqual({ disabled: true });
    await act(async () => {
      fireEvent.press(decrease);
    });

    expect(onIncrease).not.toHaveBeenCalled();
    expect(view.getByRole('button', { name: 'Next From ayah' }).props.accessibilityState).toEqual({ disabled: false });
  });

  it('dims a disabled button and leaves an enabled one full strength', async () => {
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onDecrease={() => undefined} value={1} />, {
      locale: 'en',
    });

    expect(flatStyle(view.getByTestId('ayah-range-stepper-decrease').props.style).backgroundColor).toBe('#fffdf8');
    expect(flatStyle(view.getByTestId('ayah-range-stepper-increase').props.style).backgroundColor).toBe('#f7f3ea');
  });

  it('has no background of its own, and round buttons with a 1 point card stroke', async () => {
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onDecrease={() => undefined} value={3} />, {
      locale: 'en',
    });
    const button = flatStyle(view.getByTestId('ayah-range-stepper-decrease').props.style);

    expect(flatStyle(view.getByTestId('ayah-range-stepper').props.style).backgroundColor).toBeUndefined();
    expect(button.borderRadius).toBe(22);
    expect(button.borderWidth).toBe(1);
    expect(button.borderColor).toBeDefined();
  });

  it('makes the value a polite live region', async () => {
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" value={3} />, { locale: 'en' });

    expect(view.getByTestId('ayah-range-stepper-value').props.accessibilityLiveRegion).toBe('polite');
  });

  it('keeps the buttons 44 by 44 points', async () => {
    const view = await renderUi(<AyahRangeStepper label="From" name="From ayah" onDecrease={() => undefined} value={3} />, {
      locale: 'en',
    });

    const style = flatStyle(view.getByTestId('ayah-range-stepper-increase').props.style);
    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
  });

  it('renders under Arabic with the label at the reading start', async () => {
    const view = await renderUi(<AyahRangeStepper label="من" name="من الآية" onDecrease={() => undefined} onIncrease={() => undefined} value={2} />, {
      locale: 'ar',
    });

    expect(view.getByText('من')).toBeOnTheScreen();
    expect(view.getByTestId('ayah-range-stepper-value').props.children).toBe('٢');
  });
});
