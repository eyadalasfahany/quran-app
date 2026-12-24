import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../jest/render-ui';
import { StepperRow } from './StepperRow';

const base = { label: 'Counts', min: 1, max: 10, testID: 'row' };

describe('StepperRow', () => {
  it('shows the label and the value in Arabic digits', async () => {
    const view = await renderUi(
      <StepperRow {...base} label="عدد التسبيحات" onDecrease={jest.fn()} onIncrease={jest.fn()} value={100} />,
    );

    expect(view.getByText('عدد التسبيحات')).toBeOnTheScreen();
    expect(view.getByTestId('row-value')).toHaveTextContent('١٠٠');
  });

  it('steps down and up from its buttons', async () => {
    const onDecrease = jest.fn();
    const onIncrease = jest.fn();
    const view = await renderUi(<StepperRow {...base} onDecrease={onDecrease} onIncrease={onIncrease} value={5} />);

    await fireEvent.press(view.getByRole('button', { name: 'تقليل' }));
    await fireEvent.press(view.getByRole('button', { name: 'زيادة' }));

    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onIncrease).toHaveBeenCalledTimes(1);
  });

  it('disables the down button at min and the up button at max', async () => {
    const low = await renderUi(<StepperRow {...base} onDecrease={jest.fn()} onIncrease={jest.fn()} value={1} />);
    expect(low.getByRole('button', { name: 'تقليل' })).toBeDisabled();
    expect(low.getByRole('button', { name: 'زيادة' })).toBeEnabled();

    const high = await renderUi(<StepperRow {...base} onDecrease={jest.fn()} onIncrease={jest.fn()} value={10} />);
    expect(high.getByRole('button', { name: 'زيادة' })).toBeDisabled();
    expect(high.getByRole('button', { name: 'تقليل' })).toBeEnabled();
  });

  it('uses the given button labels', async () => {
    const view = await renderUi(
      <StepperRow
        {...base}
        decreaseLabel="Fewer"
        increaseLabel="More"
        onDecrease={jest.fn()}
        onIncrease={jest.fn()}
        value={5}
      />,
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: 'Fewer' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'More' })).toBeOnTheScreen();
  });

  it('reads in English with the default labels', async () => {
    const view = await renderUi(
      <StepperRow {...base} label="Counts per day" onDecrease={jest.fn()} onIncrease={jest.fn()} value={33} />,
      { locale: 'en' },
    );

    expect(view.getByTestId('row-value')).toHaveTextContent('33');
    expect(view.getByRole('button', { name: 'Decrease' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Increase' })).toBeOnTheScreen();
  });
});
