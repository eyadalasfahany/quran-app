import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { ZakatResultBar } from './ZakatResultBar';

const props = {
  zakatableLabel: 'المال الخاضع للزكاة',
  zakatable: '٢٣٩٬٠٤٢ ج.م',
  dueLabel: 'الزكاة المستحقة الآن',
  due: '٥٬٩٧٦ ج.م',
  testID: 'bar',
};

describe('ZakatResultBar', () => {
  it('shows zakatable wealth and the zakat figure with their labels', async () => {
    await renderUi(<ZakatResultBar {...props} />);
    expect(screen.getByText('٢٣٩٬٠٤٢ ج.م')).toBeTruthy();
    expect(screen.getByText('٥٬٩٧٦ ج.م')).toBeTruthy();
  });

  it('is a summary region named by both figures', async () => {
    await renderUi(<ZakatResultBar {...props} />);
    expect(screen.getByLabelText(/المال الخاضع للزكاة.*٥٬٩٧٦/)).toBeTruthy();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatResultBar {...props} />, { locale });
    expect(screen.getByTestId('bar')).toBeTruthy();
  });

  it('uses no raw colour literals', () => {
    expect(featureComponentLiterals('features/zakat/components/ZakatResultBar.tsx')).toEqual([]);
  });

  it('stays mounted and hides with display none when hidden', async () => {
    await renderUi(<ZakatResultBar {...props} hidden testID="bar" />);
    expect(StyleSheet.flatten(screen.getByTestId('bar', { includeHiddenElements: true }).props.style).display).toBe('none');
  });

  it('pads above the bottom system bar', async () => {
    await renderUi(<ZakatResultBar {...props} bottomInset={48} />);
    expect(StyleSheet.flatten(screen.getByTestId('bar').props.style).paddingBottom).toBe(48 + 16);
  });
});
