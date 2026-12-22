import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaCard } from './KhatmaCard';

const BASE = {
  dayIndex: 12,
  doneToday: false,
  durationDays: 30,
  name: 'ختمة التلاوة',
  onPress: jest.fn(),
  pagesToday: 8,
  progress: 0.38,
  todayTarget: 20,
  type: 'tilawah' as const,
};

describe('KhatmaCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('draws the ring percent, name, type, day and today line from the frame', async () => {
    const view = await renderUi(<KhatmaCard {...BASE} />);

    // The ring is decorative (hidden from accessibility), so its percent is checked through the card's label.
    expect(view.getByRole('button').props.accessibilityLabel).toContain('٣٨٪');
    expect(view.getByText('ختمة التلاوة')).toBeOnTheScreen();
    expect(view.getByText('تلاوة')).toBeOnTheScreen();
    expect(view.getByText('اليوم ١٢ من ٣٠')).toBeOnTheScreen();
    expect(view.getByText('٨ من ٢٠ صفحة')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-card-today')).toBeOnTheScreen();
  });

  it('is one button whose label carries the whole card', async () => {
    const view = await renderUi(<KhatmaCard {...BASE} reminderLabel="٩:٠٠ م" />);

    const button = view.getByRole('button');
    expect(button.props.accessibilityLabel).toContain('ختمة التلاوة');
    expect(button.props.accessibilityLabel).toContain('٨ من ٢٠ صفحة');
    expect(button.props.accessibilityLabel).toContain('٩:٠٠ م');
  });

  it('presses through onPress', async () => {
    const view = await renderUi(<KhatmaCard {...BASE} />);

    fireEvent.press(view.getByRole('button'));
    expect(BASE.onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the check and the done line, with the bar full, once today is done', async () => {
    const view = await renderUi(<KhatmaCard {...BASE} doneToday pagesToday={20} />);

    expect(view.getByText('اكتمل ورد اليوم')).toBeOnTheScreen();
    expect(view.queryByText('٢٠ من ٢٠ صفحة')).toBeNull();
    expect(view.getByTestId('khatma-card-today-fill')).toHaveStyle({ width: '100%' });
  });

  it('shows the bell and its label only when a reminder label is given', async () => {
    const without = await renderUi(<KhatmaCard {...BASE} reminderLabel={null} />);
    expect(without.queryByText('بعد الفجر')).toBeNull();

    const withLabel = await renderUi(<KhatmaCard {...BASE} reminderLabel="بعد الفجر" />);
    expect(withLabel.getByText('بعد الفجر')).toBeOnTheScreen();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<KhatmaCard {...BASE} />, { locale });

    expect(view.getByRole('button')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaCard.tsx')).toEqual([]);
  });
});
