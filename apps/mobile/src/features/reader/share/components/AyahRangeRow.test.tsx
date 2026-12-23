import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';

import { AyahRangeRow, type RangeSteps } from './AyahRangeRow';

const all: RangeSteps = { startDown: true, startUp: true, endDown: true, endUp: true };
const none: RangeSteps = { startDown: false, startUp: false, endDown: false, endUp: false };

describe('AyahRangeRow', () => {
  it('shows the start and the end side by side, in Arabic digits in Arabic', async () => {
    const view = await renderUi(<AyahRangeRow can={all} end={14} onStep={() => undefined} start={13} />, { locale: 'ar' });

    expect(view.getByTestId('share-range-start-value').props.children).toBe('١٣');
    expect(view.getByTestId('share-range-end-value').props.children).toBe('١٤');
  });

  it('shows the start and the end in Latin digits in English', async () => {
    const view = await renderUi(<AyahRangeRow can={all} end={14} onStep={() => undefined} start={13} />, { locale: 'en' });

    expect(view.getByTestId('share-range-start-value').props.children).toBe('13');
    expect(view.getByTestId('share-range-end-value').props.children).toBe('14');
  });

  it('calls onStep with the start and the delta for the start buttons', async () => {
    const onStep = jest.fn();
    const view = await renderUi(<AyahRangeRow can={all} end={5} onStep={onStep} start={3} />, { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Previous From ayah' }));
    });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next From ayah' }));
    });

    expect(onStep).toHaveBeenNthCalledWith(1, 'start', -1);
    expect(onStep).toHaveBeenNthCalledWith(2, 'start', 1);
  });

  it('calls onStep with the end and the delta for the end buttons', async () => {
    const onStep = jest.fn();
    const view = await renderUi(<AyahRangeRow can={all} end={5} onStep={onStep} start={3} />, { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Previous To ayah' }));
    });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next To ayah' }));
    });

    expect(onStep).toHaveBeenNthCalledWith(1, 'end', -1);
    expect(onStep).toHaveBeenNthCalledWith(2, 'end', 1);
  });

  it('does not call onStep for a button the limits have disabled', async () => {
    const onStep = jest.fn();
    const view = await renderUi(<AyahRangeRow can={none} end={1} onStep={onStep} start={1} />, { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Previous From ayah' }));
    });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next To ayah' }));
    });

    expect(onStep).not.toHaveBeenCalled();
  });

  it('passes each disabled flag from can to its button', async () => {
    const view = await renderUi(
      <AyahRangeRow can={{ startDown: false, startUp: true, endDown: true, endUp: false }} end={5} onStep={() => undefined} start={1} />,
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: 'Previous From ayah' }).props.accessibilityState).toEqual({ disabled: true });
    expect(view.getByRole('button', { name: 'Next From ayah' }).props.accessibilityState).toEqual({ disabled: false });
    expect(view.getByRole('button', { name: 'Previous To ayah' }).props.accessibilityState).toEqual({ disabled: false });
    expect(view.getByRole('button', { name: 'Next To ayah' }).props.accessibilityState).toEqual({ disabled: true });
  });

  it.each(locales)('names the steppers in %s', async (locale) => {
    const view = await renderUi(<AyahRangeRow can={all} end={5} onStep={() => undefined} start={3} />, { locale });

    expect(view.getByTestId('share-range-start')).toBeOnTheScreen();
    expect(view.getByTestId('share-range-end')).toBeOnTheScreen();
  });

  it('renders under Arabic', async () => {
    const view = await renderUi(<AyahRangeRow can={all} end={5} onStep={() => undefined} start={3} testID="range-x" />, { locale: 'ar' });

    expect(view.getByTestId('range-x-start')).toBeOnTheScreen();
    expect(view.getByTestId('range-x-end')).toBeOnTheScreen();
  });

  it('draws the two steppers in one card, with a hairline divider between them', async () => {
    const view = await renderUi(<AyahRangeRow can={all} end={5} onStep={() => undefined} start={3} />, { locale: 'en' });

    expect(view.getByTestId('share-range-card')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('share-range-divider', { includeHiddenElements: true }).props.style).width).toBe(1);
  });
});
