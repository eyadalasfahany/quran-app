import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../jest/render-ui';

import { V2ListRow } from './V2ListRow';

describe('V2ListRow with a trailing value and no icon or chevron', () => {
  it.each(locales)('speaks title, subtitle and value in order (%s)', async (locale) => {
    const separator = locale === 'ar' ? '، ' : ', ';
    await renderUi(
      <V2ListRow chevron={false} onPress={() => undefined} subtitle="جلسات أتممتها" testID="row" title="الأذكار" value="١١" />,
      { locale },
    );
    expect(screen.getByRole('button', { name: `الأذكار${separator}جلسات أتممتها${separator}١١` })).toBeTruthy();
  });

  it('draws no icon square and no chevron when given neither', async () => {
    await renderUi(<V2ListRow chevron={false} onPress={() => undefined} testID="row" title="الحديث" value="١٧" />);
    expect(screen.queryByTestId('row-icon')).toBeNull();
    expect(screen.getByText('١٧')).toBeTruthy();
  });

  it('shows the value as text the screen reader and the visual both read', async () => {
    await renderUi(<V2ListRow chevron={false} onPress={() => undefined} title="الاستماع" value="٤٦ د" />);
    expect(screen.getByText('٤٦ د')).toBeTruthy();
  });

  it('calls onPress when the row is pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<V2ListRow chevron={false} onPress={onPress} title="الأدعية" value="٥" />);
    fireEvent.press(screen.getByRole('button', { name: 'الأدعية، ٥' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
