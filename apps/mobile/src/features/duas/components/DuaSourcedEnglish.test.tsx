import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { typeScale } from '@quran/design-tokens';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { DuaSourcedEnglish } from './DuaSourcedEnglish';

const TEXT = 'FIXTURE meaning 1 — not a dua, shown whole without any line limit';

describe('DuaSourcedEnglish', () => {
  it('renders the English text', async () => {
    await renderUi(<DuaSourcedEnglish text={TEXT} />, { locale: 'en' });
    expect(screen.getByTestId('dua-sourced-english')).toBeOnTheScreen();
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('is left to LTR and centred', async () => {
    await renderUi(<DuaSourcedEnglish text={TEXT} />, { locale: 'en' });
    const style = StyleSheet.flatten(screen.getByText(TEXT).props.style);
    expect(style.writingDirection).toBe('ltr');
    expect(style.textAlign).toBe('center');
  });

  it('never truncates the text', async () => {
    await renderUi(<DuaSourcedEnglish text={TEXT} />, { locale: 'en' });
    expect(screen.getByText(TEXT).props.numberOfLines).toBeUndefined();
  });

  it('scales the size with fontScale', async () => {
    await renderUi(<DuaSourcedEnglish fontScale={1.5} text={TEXT} />, { locale: 'en' });
    const style = StyleSheet.flatten(screen.getByText(TEXT).props.style);
    expect(style.fontSize).toBe(typeScale.body.size * 1.5);
  });

  it('uses the body size at the default scale', async () => {
    await renderUi(<DuaSourcedEnglish text={TEXT} />, { locale: 'en' });
    expect(StyleSheet.flatten(screen.getByText(TEXT).props.style).fontSize).toBe(typeScale.body.size);
  });

  it('renders under Arabic layout too', async () => {
    await renderUi(<DuaSourcedEnglish text={TEXT} />);
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('uses no raw colour or fixture text in source', () => {
    expect(featureComponentLiterals('features/duas/components/DuaSourcedEnglish.tsx')).toEqual([]);
  });
});
