import { fireEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MuhasabaCredit } from './MuhasabaCredit';

describe('MuhasabaCredit', () => {
  it.each(locales)('names the author and opens the page (%s)', async (locale) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const view = await renderUi(<MuhasabaCredit />, { locale });
    await fireEvent.press(view.getByRole('link'));
    expect(open).toHaveBeenCalledWith('https://www.amgadsamir.com/accountability');
    expect(view.getByText(locale === 'ar' ? /الشيخ أمجد سمير/ : /Sheikh Amgad Samir/)).toBeOnTheScreen();
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaCredit.tsx')).toEqual([]);
  });
});
