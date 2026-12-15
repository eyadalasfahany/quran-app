import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeTile } from './HomeTile';

const chevron = { ios: 'list.bullet', android: 'format_list_bulleted' } as const;

describe('HomeTile', () => {
  it('shows the label, the subtitle and the icon tile', async () => {
    const view = await renderUi(<HomeTile icon={chevron} label="السور" onPress={() => undefined} subtitle="١١٤ سورة" />);

    expect(view.getByText('السور')).toBeOnTheScreen();
    expect(view.getByText('١١٤ سورة')).toBeOnTheScreen();
    expect(view.getByTestId('v2-icon-tile', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('is a button labelled with the title and the subtitle', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<HomeTile icon={chevron} label="السور" onPress={onPress} subtitle="١١٤ سورة" testID="tile" />);

    fireEvent.press(view.getByRole('button', { name: 'السور، ١١٤ سورة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeTile.tsx')).toEqual([]);
  });
});
