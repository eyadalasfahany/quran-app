import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { ReadingCard } from './ReadingCard';

describe('ReadingCard', () => {
  it.each(locales)('shows the text and its actions (%s)', async (locale) => {
    const view = await renderUi(
      <ReadingCard actions={<Text>أزرار</Text>}>
        <Text>نص</Text>
      </ReadingCard>,
      { locale },
    );

    expect(view.getByText('نص')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('reading-card-actions').props.style).borderTopWidth).toBeGreaterThan(0);
  });

  it('draws no action row without actions', async () => {
    const view = await renderUi(<ReadingCard>{null}</ReadingCard>);

    expect(view.queryByTestId('reading-card-actions')).toBeNull();
  });

  it('takes the height of the page only when asked', async () => {
    const view = await renderUi(<ReadingCard fill>{null}</ReadingCard>);

    expect(flatStyle(view.getByTestId('reading-card').props.style).flexGrow).toBe(1);
  });

  it('has no raw colours', () => {
    expect(rawColorLiterals('ReadingCard.tsx')).toEqual([]);
  });
});
