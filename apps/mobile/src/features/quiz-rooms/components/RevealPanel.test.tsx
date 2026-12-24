import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RevealPanel } from './RevealPanel';

describe('RevealPanel', () => {
  it('says the verdict and how many got it, with a tick circle when right', async () => {
    await renderUi(<RevealPanel headline="أحسنت" line="أصاب ٣ من ٥" verdict="right" />);
    expect(screen.getByRole('header', { name: 'أحسنت' })).toBeTruthy();
    expect(screen.getByText('أصاب ٣ من ٥')).toBeTruthy();
    expect(screen.getByTestId('reveal-panel-mark', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws the cross circle when wrong, in English too', async () => {
    await renderUi(<RevealPanel headline="Wrong" line="1 of 5 got it" verdict="wrong" />, { locale: 'en' });
    expect(screen.getByRole('header', { name: 'Wrong' })).toBeTruthy();
    expect(screen.getByText('1 of 5 got it')).toBeTruthy();
    expect(screen.getByTestId('reveal-panel-mark', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws no circle when nobody answered', async () => {
    await renderUi(<RevealPanel headline="لا أحد" line="لم يجب أحد" verdict="none" />);
    expect(screen.queryByTestId('reveal-panel-mark', { includeHiddenElements: true })).toBeNull();
  });
});
