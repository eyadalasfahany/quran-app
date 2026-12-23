import { fireEvent } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PlayerHeader } from './PlayerHeader';

jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: () => createElement(View, {} as ComponentProps<typeof View>) };
});

const handlers = () => ({ onMinimize: jest.fn(), onMore: jest.fn() });

describe('PlayerHeader', () => {
  it.each(locales)('shows the minimize button, the now-playing label, the surah and the more button (%s)', async (locale) => {
    const view = await renderUi(<PlayerHeader {...handlers()} surah="سورة البقرة" />, { locale, theme: 'dark' });
    const minimize = locale === 'ar' ? 'تصغير المشغّل' : 'Minimize player';
    const more = locale === 'ar' ? 'خيارات التشغيل: السرعة ونطاق الآيات' : 'Playback options: speed and ayah range';

    expect(view.getByRole('button', { name: minimize })).toBeOnTheScreen();
    expect(view.getByText(locale === 'ar' ? 'يُتلى الآن' : 'Now playing')).toBeOnTheScreen();
    expect(view.getByText('سورة البقرة')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: more })).toBeEnabled();
  });

  it('calls onMinimize when the minimize button is pressed', async () => {
    const { onMinimize, onMore } = handlers();
    const view = await renderUi(<PlayerHeader onMinimize={onMinimize} onMore={onMore} surah="s" />);

    fireEvent.press(view.getByRole('button', { name: 'تصغير المشغّل' }));
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onMore).not.toHaveBeenCalled();
  });

  it('opens the playback options when the more button is pressed', async () => {
    const { onMinimize, onMore } = handlers();
    const view = await renderUi(<PlayerHeader onMinimize={onMinimize} onMore={onMore} surah="s" />);

    fireEvent.press(view.getByRole('button', { name: 'خيارات التشغيل: السرعة ونطاق الآيات' }));

    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerHeader.tsx')).toEqual([]);
  });
});
