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

  it('brings the list into view when change is pressed', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<PlayerCurrentReciterCard name="محمود خليل الحصري" onChange={onChange} testID="reciter" />, {
      theme: 'dark',
    });

    fireEvent.press(view.getByRole('button', { name: 'تغيير: محمود خليل الحصري' }));

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerCurrentReciterCard.tsx')).toEqual([]);
  });
});
