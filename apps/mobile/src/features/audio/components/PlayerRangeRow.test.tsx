import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { PlayerRangeRow } from './PlayerRangeRow';

describe('PlayerRangeRow', () => {
  it.each(locales)('shows the title and the range for %s', async (locale) => {
    const view = await renderUi(<PlayerRangeRow disabled={false} onPress={() => undefined} title="نطاق الآيات" value="الآيات ١–٧" />, {
      locale,
      theme: 'dark',
    });

    const comma = locale === 'ar' ? '، ' : ', ';
    expect(view.getByRole('button', { name: `نطاق الآيات${comma}الآيات ١–٧` })).toBeOnTheScreen();
  });

  it('opens on press', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<PlayerRangeRow disabled={false} onPress={onPress} title="t" value="v" />, { theme: 'dark' });

    fireEvent.press(view.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled without a recited ayah and does not open', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<PlayerRangeRow disabled onPress={onPress} title="t" value="v" />, { theme: 'dark' });

    expect(view.getByRole('button')).toBeDisabled();
    fireEvent.press(view.getByRole('button'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerRangeRow.tsx')).toEqual([]);
  });
});
