import { fireEvent, screen } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { DuaShowArabicRow } from './DuaShowArabicRow';

describe('DuaShowArabicRow', () => {
  it('renders the switch labelled «Show Arabic» in English', async () => {
    await renderUi(<DuaShowArabicRow onValueChange={jest.fn()} value={false} />, { locale: 'en' });
    expect(screen.getByTestId('dua-show-arabic-row')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Show Arabic' })).toBeOnTheScreen();
  });

  it('reports checked when on', async () => {
    await renderUi(<DuaShowArabicRow onValueChange={jest.fn()} value />, { locale: 'en' });
    expect(screen.getByRole('switch', { name: 'Show Arabic' })).toBeChecked();
  });

  it('reports unchecked when off', async () => {
    await renderUi(<DuaShowArabicRow onValueChange={jest.fn()} value={false} />, { locale: 'en' });
    expect(screen.getByRole('switch', { name: 'Show Arabic' })).not.toBeChecked();
  });

  it('calls onValueChange with the new value when toggled', async () => {
    const onValueChange = jest.fn();
    await renderUi(<DuaShowArabicRow onValueChange={onValueChange} value={false} />, { locale: 'en' });
    fireEvent(screen.getByRole('switch', { name: 'Show Arabic' }), 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('uses the Arabic label under Arabic layout', async () => {
    await renderUi(<DuaShowArabicRow onValueChange={jest.fn()} value={false} />);
    expect(screen.getByRole('switch', { name: 'عرض النص العربي' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours and no fixture text', () => {
    expect(rawColorLiteralsInFeature('src/features/duas/components/DuaShowArabicRow.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/duas/components/DuaShowArabicRow.tsx')).toEqual([]);
  });
});
