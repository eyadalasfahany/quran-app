import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { DiscoverDoneState } from './DiscoverDoneState';

describe('DiscoverDoneState', () => {
  it('shows «أحسنت», its line and the «تم» action', async () => {
    const view = await renderUi(<DiscoverDoneState onFinish={() => undefined} />, { locale: 'ar' });
    expect(view.getByRole('header', { name: 'أحسنت' })).toBeOnTheScreen();
    expect(view.getByText('أكملت جولة اكتشف طيبة.')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تم' })).toBeOnTheScreen();
  });

  it('acknowledges the set when «تم» is pressed', async () => {
    const onFinish = jest.fn();
    const view = await renderUi(<DiscoverDoneState onFinish={onFinish} />, { locale: 'ar' });
    await fireEvent.press(view.getByRole('button', { name: 'تم' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('is a gold card with a 52 pt check tile', async () => {
    await renderUi(<DiscoverDoneState onFinish={() => undefined} />, { locale: 'en' });
    expect(flatStyle(screen.getByTestId('v2-icon-tile', { includeHiddenElements: true }).props.style)).toMatchObject({
      height: 52,
      width: 52,
    });
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<DiscoverDoneState onFinish={() => undefined} />, { locale });
    expect(view.getByTestId('discover-done-state')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    const source = readFileSync(join(__dirname, 'DiscoverDoneState.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
