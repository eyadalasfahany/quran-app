import { amiriNaturalLeading } from '@quran/design-tokens';
import { StyleSheet } from 'react-native';

import { renderUi } from '../../../jest/render-ui';

import { SheetTitle } from './SheetTitle';

describe('SheetTitle', () => {
  it('is a header whose line is tall enough for Amiri, so iOS never cuts its letters', async () => {
    const screen = await renderUi(<SheetTitle testID="title">تذكير الختمة</SheetTitle>);
    expect(screen.getByRole('header', { name: 'تذكير الختمة' })).toBeTruthy();
    const { fontSize, lineHeight } = StyleSheet.flatten(screen.getByTestId('title').props.style);
    expect(lineHeight).toBeGreaterThanOrEqual(Math.round(fontSize * amiriNaturalLeading));
  });
});
