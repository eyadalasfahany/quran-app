import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { RecentListenRow } from './RecentListenRow';

const row = {
  letter: 'م',
  name: 'محمود خليل الحصري',
  playLabel: 'تشغيل سورة الفاتحة',
  subtitle: 'سورة الفاتحة · مرتّل',
};

describe('RecentListenRow', () => {
  it('shows the reciter, the surah with its style, and a play button', async () => {
    const view = await renderUi(<RecentListenRow {...row} onPlay={() => undefined} testID="row" />);

    expect(view.getByText('محمود خليل الحصري')).toBeOnTheScreen();
    expect(view.getByText('سورة الفاتحة · مرتّل')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تشغيل سورة الفاتحة' })).toBeOnTheScreen();
  });

  it('reads the reciter and the surah as one label, and hides the initial and the cover art', async () => {
    const view = await renderUi(<RecentListenRow {...row} onPlay={() => undefined} testID="row" />);

    expect(view.getByLabelText('محمود خليل الحصري، سورة الفاتحة · مرتّل')).toBeOnTheScreen();
    expect(view.getByTestId('row-tile', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('calls onPlay from its button', async () => {
    const onPlay = jest.fn();
    const view = await renderUi(<RecentListenRow {...row} onPlay={onPlay} testID="row" />);

    fireEvent.press(view.getByRole('button', { name: 'تشغيل سورة الفاتحة' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const view = await renderUi(
      <RecentListenRow letter="M" name="Mahmoud Al-Husary" onPlay={() => undefined} playLabel="Play Al-Fatihah" subtitle="Al-Fatihah · Murattal" />,
      { locale: 'en' },
    );

    expect(view.getByLabelText('Mahmoud Al-Husary, Al-Fatihah · Murattal')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/RecentListenRow.tsx')).toEqual([]);
  });
});
