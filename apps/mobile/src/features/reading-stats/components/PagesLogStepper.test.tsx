import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { PagesLogStepper } from './PagesLogStepper';

describe('PagesLogStepper', () => {
  it('shows the day total in Arabic digits with the plural unit under it', async () => {
    const view = await renderUi(<PagesLogStepper onDecrease={jest.fn()} onIncrease={jest.fn()} value={3} />);

    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('٣');
    expect(view.getByText('صفحات')).toBeOnTheScreen();
  });

  it('uses the singular unit for one page', async () => {
    const view = await renderUi(<PagesLogStepper onDecrease={jest.fn()} onIncrease={jest.fn()} value={1} />);

    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('١');
    expect(view.getByText('صفحة')).toBeOnTheScreen();
  });

  it('calls onDecrease and onIncrease from its round buttons', async () => {
    const onDecrease = jest.fn();
    const onIncrease = jest.fn();
    const view = await renderUi(<PagesLogStepper onDecrease={onDecrease} onIncrease={onIncrease} value={3} />);

    await fireEvent.press(view.getByRole('button', { name: 'أقل' }));
    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));

    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onIncrease).toHaveBeenCalledTimes(1);
  });

  it('disables minus at the minimum and plus at the maximum', async () => {
    const atMin = await renderUi(<PagesLogStepper onDecrease={jest.fn()} onIncrease={jest.fn()} value={0} />);
    expect(atMin.getByRole('button', { name: 'أقل' })).toBeDisabled();
    expect(atMin.getByRole('button', { name: 'أكثر' })).toBeEnabled();

    const atMax = await renderUi(<PagesLogStepper max={604} onDecrease={jest.fn()} onIncrease={jest.fn()} value={604} />);
    expect(atMax.getByRole('button', { name: 'أكثر' })).toBeDisabled();
    expect(atMax.getByRole('button', { name: 'أقل' })).toBeEnabled();
  });

  it('labels the value with its page count for screen readers', async () => {
    const view = await renderUi(<PagesLogStepper onDecrease={jest.fn()} onIncrease={jest.fn()} value={3} />);

    expect(view.getByLabelText('٣ صفحات')).toBeOnTheScreen();
  });

  it('reads in English', async () => {
    const view = await renderUi(<PagesLogStepper onDecrease={jest.fn()} onIncrease={jest.fn()} value={3} />, {
      locale: 'en',
    });

    expect(view.getByTestId('pages-log-stepper-number')).toHaveTextContent('3');
    expect(view.getByText('pages')).toBeOnTheScreen();
    expect(view.getByLabelText('3 pages')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Less' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'More' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/reading-stats/components/PagesLogStepper.tsx')).toEqual([]);
  });
});
