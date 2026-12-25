import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { DailyProgressRow } from './DailyProgressRow';

describe('DailyProgressRow', () => {
  it('shows the goal and its count', async () => {
    const view = await renderUi(<DailyProgressRow done={false} label="وردك اليومي" value="٤ من ٢١ صفحة" />);

    expect(view.getByText('وردك اليومي')).toBeOnTheScreen();
    expect(view.getByText('٤ من ٢١ صفحة')).toBeOnTheScreen();
  });

  it('reads as one line with its state for a screen reader', async () => {
    const open = await renderUi(<DailyProgressRow done={false} label="المسبحة" value="٥٠ من ١٠٠" />);
    expect(open.getByLabelText('المسبحة، ٥٠ من ١٠٠').props.accessibilityState).toEqual({ checked: false });

    const done = await renderUi(<DailyProgressRow done label="أذكار الصباح" value="مكتمل" />);
    expect(done.getByLabelText('أذكار الصباح، مكتمل').props.accessibilityState).toEqual({ checked: true });
  });

  it('reads in English', async () => {
    const view = await renderUi(<DailyProgressRow done={false} label="Misbaha" value="50 of 100" />, { locale: 'en' });

    expect(view.getByLabelText('Misbaha, 50 of 100')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/DailyProgressRow.tsx')).toEqual([]);
  });
});

describe('DailyProgressRow marked by hand', () => {
  it('is a checkbox that marks an open goal when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<DailyProgressRow done={false} label="المسبحة" onPress={onPress} value="٥٠ من ١٠٠" />);

    const box = view.getByRole('checkbox', { name: 'المسبحة، ٥٠ من ١٠٠' });
    expect(box.props.accessibilityState).toEqual({ checked: false });
    expect(box.props.accessibilityHint).toBe('اضغط لتحديده كمكتمل');
    fireEvent.press(box);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is not a checkbox once done', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<DailyProgressRow done label="أذكار الصباح" onPress={onPress} value="مكتمل" />);

    expect(view.queryByRole('checkbox')).toBeNull();
    expect(view.getByLabelText('أذكار الصباح، مكتمل').props.accessibilityState).toEqual({ checked: true });

  });

  it('is a plain row without onPress', async () => {
    const view = await renderUi(<DailyProgressRow done={false} label="المسبحة" value="٥٠ من ١٠٠" />);
    expect(view.queryByRole('checkbox')).toBeNull();
  });

  it('reads in English', async () => {
    const view = await renderUi(<DailyProgressRow done={false} label="Misbaha" onPress={() => undefined} value="50 of 100" />, {
      locale: 'en',
    });

    expect(view.getByRole('checkbox', { name: 'Misbaha, 50 of 100' })).toHaveProp('accessibilityHint', 'Marks it as done');
  });
});
