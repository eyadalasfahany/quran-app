import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NamesSourceLink } from './NamesSourceLink';

const LABEL = 'القائمة: سنن الترمذي، الحديث ٣٥٠٧';

describe('NamesSourceLink', () => {
  it.each(locales)('is a link that calls onPress (%s)', async (locale) => {
    const onPress = jest.fn();
    const view = await renderUi(<NamesSourceLink label={LABEL} onPress={onPress} variant="body" />, { locale });
    fireEvent.press(view.getByRole('link', { name: LABEL }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is plain text without onPress', async () => {
    const view = await renderUi(<NamesSourceLink label={LABEL} variant="caption" />);
    expect(view.getByText(LABEL)).toBeOnTheScreen();
    expect(view.queryByRole('link')).toBeNull();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NamesSourceLink.tsx')).toEqual([]);
  });
});
