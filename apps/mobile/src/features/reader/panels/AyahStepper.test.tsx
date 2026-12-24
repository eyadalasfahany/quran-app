import { fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { AyahStepper } from './AyahStepper';

describe('AyahStepper', () => {
  it('renders previous and next buttons', async () => {
    const screen = await renderUi(<AyahStepper onNext={jest.fn()} onPrevious={jest.fn()} />, {
      locale: 'en',
    });

    expect(screen.getByRole('button', { name: 'Previous ayah' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next ayah' })).toBeOnTheScreen();
  });

  it('calls the handlers on press', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const screen = await renderUi(<AyahStepper onNext={onNext} onPrevious={onPrevious} />, {
      locale: 'en',
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Previous ayah' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next ayah' }));

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables a side with no handler', async () => {
    const screen = await renderUi(<AyahStepper onNext={jest.fn()} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Previous ayah' }).props.accessibilityState).toEqual({ disabled: true });
    expect(screen.getByRole('button', { name: 'Next ayah' }).props.accessibilityState).toEqual({ disabled: false });
  });

  it('keeps each label on one line that shrinks, so English never wraps mid-word', async () => {
    const screen = await renderUi(<AyahStepper />, { locale: 'en' });

    expect(screen.getByText('Previous ayah').props).toMatchObject({ adjustsFontSizeToFit: true, numberOfLines: 1 });
  });

  it('keeps the bar no wider than on a 560 card when the sheet spans an iPad', async () => {
    const screen = await renderUi(<AyahStepper />, { locale: 'ar' });

    expect(flatStyle(screen.getByTestId('ayah-stepper-column').props.style)).toMatchObject({ maxWidth: 560, width: '100%' });
  });

  it('floats the pill above the bottom edge, centred, at the frame inset', async () => {
    const screen = await renderUi(<AyahStepper />, { locale: 'ar' });
    const bar = flatStyle(screen.getByTestId('ayah-stepper').props.style);

    expect(bar).toMatchObject({ bottom: themes.light.size.pillInset, position: 'absolute', alignItems: 'center' });
  });

  it.each(locales)('lays the buttons out in %s', async (locale) => {
    const screen = await renderUi(<AyahStepper />, { locale });
    expect(screen.getByTestId('ayah-stepper-previous')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/AyahStepper.tsx')).toEqual([]);
  });
});
