import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatHawlQuestion } from './ZakatHawlQuestion';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

describe('ZakatHawlQuestion', () => {
  it('asks the Hanafi question with nothing chosen at first', async () => {
    await renderUi(<ZakatHawlQuestion madhhab="hanafi" onChange={jest.fn()} value={null} />);
    expect(screen.getByText('هل بلغ مالك النصاب في أول الحول وفي آخره؟')).toBeTruthy();
    screen.getAllByRole('tab').forEach((tab) => expect(tab.props.accessibilityState.selected).toBe(false));
  });

  it('reports yes and no', async () => {
    const onChange = jest.fn();
    await renderUi(<ZakatHawlQuestion madhhab="hanafi" onChange={onChange} value={null} />);
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'نعم' })); });
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'لا / لست متأكدًا' })); });
    expect(onChange).toHaveBeenNthCalledWith(1, true);
    expect(onChange).toHaveBeenNthCalledWith(2, false);
  });

  it('marks the saved answer as selected', async () => {
    await renderUi(<ZakatHawlQuestion madhhab="hanafi" onChange={jest.fn()} value={false} />);
    expect(screen.getByRole('tab', { name: 'لا / لست متأكدًا' }).props.accessibilityState.selected).toBe(true);
  });

  it.each([
    ['hanafi', 'هل بلغ مالك النصاب في أول الحول وفي آخره؟'],
    ['maliki', 'هل مرّ حول هجري كامل ومالك بالغ النصاب، ولم ينقص عنه إلا ما أكمله الربح؟'],
    ['shafii', 'هل بقي مالك فوق النصاب حولًا هجريًا كاملًا دون أن ينقص عنه؟'],
    ['hanbali', 'هل بقي مالك فوق النصاب حولًا هجريًا كاملًا دون أن ينقص عنه؟'],
    ['egypt', 'هل مرّ عام هجري كامل منذ بلغ مالك النصاب أول مرة؟ (ما يُضاف إليه أثناء العام يُزكّى معه)'],
  ] as const)('asks the %s question', async (madhhab, question) => {
    await renderUi(<ZakatHawlQuestion madhhab={madhhab} onChange={jest.fn()} value={null} />);
    expect(screen.getByText(question)).toBeTruthy();
  });

  it('shows the Hanafi hawl notes with their pages', async () => {
    await renderUi(<ZakatHawlQuestion madhhab="hanafi" onChange={jest.fn()} value={null} />);
    expect(screen.getByText(/ص١٨٠٦\)$/)).toBeTruthy();
  });

  it('shows no notes for the Egyptian option', async () => {
    await renderUi(<ZakatHawlQuestion madhhab="egypt" onChange={jest.fn()} value={null} />);
    expect(screen.queryByText(/ص١٨٠٣/)).toBeNull();
    expect(screen.getByText(/ما يُضاف إليه أثناء العام/)).toBeTruthy();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatHawlQuestion madhhab="shafii" onChange={jest.fn()} value={null} />, { locale });
    expect(screen.getByTestId('zakat-hawl')).toBeTruthy();
  });
});
