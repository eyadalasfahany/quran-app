import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { DuaExcerptAttribution } from './DuaExcerptAttribution';

describe('DuaExcerptAttribution', () => {
  it('renders the attribution line in Arabic', async () => {
    await renderUi(<DuaExcerptAttribution />);
    expect(screen.getByTestId('dua-excerpt-attribution')).toBeOnTheScreen();
    expect(screen.getByText('من حديث في HadeethEnc')).toBeOnTheScreen();
  });

  it('renders the attribution line in English', async () => {
    await renderUi(<DuaExcerptAttribution />, { locale: 'en' });
    expect(screen.getByText('From a hadith on HadeethEnc')).toBeOnTheScreen();
  });

  it('is centred and muted at the subhead size', async () => {
    await renderUi(<DuaExcerptAttribution />);
    const style = StyleSheet.flatten(screen.getByText('من حديث في HadeethEnc').props.style);
    expect(style.textAlign).toBe('center');
    expect(style.fontSize).toBe(15);
  });

  it('uses no fixture text or raw colour in source', () => {
    expect(featureComponentLiterals('features/duas/components/DuaExcerptAttribution.tsx')).toEqual([]);
  });
});
