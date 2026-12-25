import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MuhasabaHomeRow } from './MuhasabaHomeRow';

describe('MuhasabaHomeRow', () => {
  it.each(['light', 'sepia', 'dark'] as const)('is a way in with its count (%s)', async (theme) => {
    const onPress = jest.fn();
    const view = await renderUi(<MuhasabaHomeRow done={false} onPress={onPress} value="١٨ من ٣٤" />, { theme });
    await fireEvent.press(view.getByRole('button', { name: 'محاسبة اليوم، ١٨ من ٣٤' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaHomeRow.tsx')).toEqual([]);
  });
});
