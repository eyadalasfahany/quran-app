import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { PlayerCurrentReciterCard } from './PlayerCurrentReciterCard';

describe('PlayerCurrentReciterCard', () => {
  it.each(locales)('shows the label, the name and the change action for %s', async (locale) => {
    const view = await renderUi(<PlayerCurrentReciterCard name="محمود خليل الحصري" onChange={() => undefined} testID="reciter" />, {
      locale,
      theme: 'dark',
    });

    expect(view.getByText('محمود خليل الحصري')).toBeOnTheScreen();
    expect(view.getByTestId('reciter-change')).toBeOnTheScreen();
  });

  it('shows the downloaded line when the reciter is cached', async () => {
    const view = await renderUi(
      <PlayerCurrentReciterCard downloaded name="محمود خليل الحصري" onChange={() => undefined} testID="reciter" />,
      { locale: 'ar', theme: 'dark' },
    );

    expect(view.getByTestId('reciter-downloaded')).toHaveTextContent('محمّل');
  });

  it('brings the list into view when change is pressed', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<PlayerCurrentReciterCard name="محمود خليل الحصري" onChange={onChange} testID="reciter" />, {
      theme: 'dark',
    });

    fireEvent.press(view.getByRole('button', { name: 'تغيير: محمود خليل الحصري' }));

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    [0, 0],
    [1, 1],
    [5, 2],
  ])('draws %i other reciters as %i covers in the change pill', async (count, covers) => {
    const view = await renderUi(
      <PlayerCurrentReciterCard name="محمود خليل الحصري" onChange={() => undefined} previewCount={count} testID="reciter" />,
      { theme: 'dark' },
    );

    expect(view.queryAllByTestId(/^reciter-preview-\d$/, { includeHiddenElements: true })).toHaveLength(covers);
    expect(view.queryByText('ط', { includeHiddenElements: true })).toBeNull();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerCurrentReciterCard.tsx')).toEqual([]);
  });
});
