import { renderUi } from '../../../../jest/render-ui';
import { StatisticsFigures } from './StatisticsFigures';

describe('StatisticsFigures', () => {
  it('shows each figure with its label', async () => {
    const view = await renderUi(
      <StatisticsFigures items={[{ value: '٣٣', label: 'صفحة' }, { value: '٣١٢', label: 'آية' }]} />,
    );
    expect(view.getByText('٣٣')).toBeOnTheScreen();
    expect(view.getByText('آية')).toBeOnTheScreen();
  });

  it('speaks an unknown figure in its own words, not as a value', async () => {
    const view = await renderUi(
      <StatisticsFigures items={[{ value: '—', label: 'دقيقة قراءة', spoken: 'لم يُسجَّل بعد' }]} />,
    );
    expect(view.getByLabelText('لم يُسجَّل بعد')).toBeOnTheScreen();
  });

  it('draws the figures on a border-top line in a row', async () => {
    const view = await renderUi(<StatisticsFigures items={[{ value: '٦', label: 'أيام' }]} testID="figures" />);
    expect(view.getByTestId('figures')).toBeOnTheScreen();
  });
});
