import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ZakatFitrPeopleCard } from './ZakatFitrPeopleCard';

describe('ZakatFitrPeopleCard', () => {
  it('shows the count in Arabic digits and the madhhab note', async () => {
    await renderUi(<ZakatFitrPeopleCard madhhab="hanafi" onChange={jest.fn()} people={4} />);

    expect(screen.getByTestId('zakat-fitr-people')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-people-stepper-value')).toHaveTextContent('٤');
    expect(screen.getByText(/ص٢٠٣٨/)).toBeTruthy();
  });

  it('steps the count down and up', async () => {
    const onChange = jest.fn();
    await renderUi(<ZakatFitrPeopleCard madhhab="maliki" onChange={onChange} people={4} />);

    await fireEvent.press(screen.getByTestId('zakat-fitr-people-stepper-decrease'));
    await fireEvent.press(screen.getByTestId('zakat-fitr-people-stepper-increase'));

    expect(onChange).toHaveBeenNthCalledWith(1, 3);
    expect(onChange).toHaveBeenNthCalledWith(2, 5);
  });

  it('disables the down button at one person', async () => {
    await renderUi(<ZakatFitrPeopleCard madhhab="maliki" onChange={jest.fn()} people={1} />);

    expect(screen.getByTestId('zakat-fitr-people-stepper-decrease')).toBeDisabled();
  });

  it('reads in English with its labels', async () => {
    await renderUi(<ZakatFitrPeopleCard madhhab="egypt" onChange={jest.fn()} people={2} />, { locale: 'en' });

    expect(screen.getByTestId('zakat-fitr-people-stepper-decrease')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-people-stepper-increase')).toBeTruthy();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrPeopleCard.tsx')).toEqual([]);
  });
});
