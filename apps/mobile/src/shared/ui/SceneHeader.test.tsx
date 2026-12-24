import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { SceneHeader } from './SceneHeader';

describe('SceneHeader', () => {
  it.each(locales)('shows the title as the heading, and the line under it (%s)', async (locale) => {
    const view = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={jest.fn()} subtitle="سطر" title="عنوان" />, { locale });

    expect(view.getByRole('header', { name: 'عنوان' })).toBeOnTheScreen();
    expect(view.getByText('سطر')).toBeOnTheScreen();
    expect(view.queryByTestId('scene-header-progress')).toBeNull();
  });

  it('goes back, or closes', async () => {
    const onLeading = jest.fn();
    const back = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={onLeading} title="عنوان" />);
    await fireEvent.press(back.getByRole('button', { name: 'رجوع' }));
    await back.unmount();
    const close = await renderUi(<SceneHeader leading="close" leadingLabel="إغلاق" onLeading={onLeading} title="عنوان" />);
    await fireEvent.press(close.getByTestId('scene-header-close'));

    expect(onLeading).toHaveBeenCalledTimes(2);
  });

  it('centres the title and draws an accessible progress bar', async () => {
    const view = await renderUi(<SceneHeader centered leading="close" leadingLabel="إغلاق" onLeading={jest.fn()} progress={0.5} title="عنوان" />);

    expect(flatStyle(view.getByTestId('scene-header-title').props.style).textAlign).toBe('center');
    expect(view.getByRole('progressbar').props.accessibilityValue).toMatchObject({ now: 50 });
  });

  it('draws the page buttons at the end', async () => {
    const view = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={jest.fn()} title="عنوان" trailing={<Text>زر</Text>} />);

    expect(view.getByText('زر')).toBeOnTheScreen();
  });

  it('caps the title at two lines, or shows all of it when asked', async () => {
    const capped = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={jest.fn()} title="عنوان" />);
    expect(capped.getByTestId('scene-header-title').props.numberOfLines).toBe(2);
    await capped.unmount();
    const whole = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={jest.fn()} title="عنوان" titleLines={0} />);
    expect(whole.getByTestId('scene-header-title').props.numberOfLines).toBeUndefined();
  });

  it('draws the button alone when the page has no title', async () => {
    const view = await renderUi(<SceneHeader leadingLabel="رجوع" onLeading={jest.fn()} />);
    expect(view.queryByTestId('scene-header-title')).toBeNull();
    expect(view.getByRole('button', { name: 'رجوع' })).toBeOnTheScreen();
  });

  it('has no raw colours', () => {
    expect(rawColorLiterals('SceneHeader.tsx')).toEqual([]);
  });
});
