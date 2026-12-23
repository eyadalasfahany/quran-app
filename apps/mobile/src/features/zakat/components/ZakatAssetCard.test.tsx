import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatAssetCard } from './ZakatAssetCard';

const icon = { ios: 'chart.line.uptrend.xyaxis', android: 'show_chart' } as const;
const fields = [
  { id: 'trading', label: 'أسهم للمتاجرة (القيمة السوقية)', value: '٢٥٬٠٠٠' },
  { id: 'longTerm', label: 'أسهم للاستثمار طويل الأجل', value: '٠' },
];

function card(overrides = {}) {
  return (
    <ZakatAssetCard
      fields={fields}
      icon={icon}
      onBlur={jest.fn()}
      onChange={jest.fn()}
      onFocus={jest.fn()}
      testID="asset"
      title="الأسهم والصناديق"
      total="٢٥٬٠٠٠ ج.م"
      unit="ج.م"
      {...overrides}
    />
  );
}

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

describe('ZakatAssetCard', () => {
  it('shows the title, total and one field per amount', async () => {
    await renderUi(card());
    expect(screen.getByText('الأسهم والصناديق')).toBeTruthy();
    expect(screen.getByText('٢٥٬٠٠٠ ج.م')).toBeTruthy();
    expect(screen.getByLabelText('أسهم للاستثمار طويل الأجل')).toBeTruthy();
    expect(screen.getAllByText('ج.م')).toHaveLength(2);
  });

  it('reports the changed field by its id', async () => {
    const onChange = jest.fn();
    await renderUi(card({ onChange }));
    await act(async () => { fireEvent.changeText(screen.getByTestId('asset-longTerm'), '٥٠٠'); });
    expect(onChange).toHaveBeenCalledWith('longTerm', '٥٠٠');
  });

  it('shows the note when given', async () => {
    await renderUi(card({ note: 'أسهم الشركات الصناعية: انظر ما ذكره الزحيلي (ص١٨٥٣–١٨٥٤).' }));
    expect(screen.getByText(/ص١٨٥٣–١٨٥٤/)).toBeTruthy();
  });

  it('shows the trader choice only when given, and reports it', async () => {
    const onTrader = jest.fn();
    await renderUi(card({ trader: { value: null, onChange: onTrader } }));
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'أحتفظ بالمخزون لأبيعه بسعر أفضل' })); });
    expect(onTrader).toHaveBeenCalledWith('holding');
  });

  it('hides the trader choice otherwise', async () => {
    await renderUi(card());
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(card(), { locale });
    expect(screen.getByTestId('asset')).toBeTruthy();
  });
});
