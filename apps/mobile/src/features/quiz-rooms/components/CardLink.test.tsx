import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi, flatStyle } from '../../../../jest/render-ui';

import { CardLink } from './CardLink';

describe('CardLink', () => {
  it('draws a button with its title and subtitle, and a hairline above it', async () => {
    await renderUi(<CardLink onPress={() => undefined} subtitle="يلعب أسئلتك نفسها" testID="link" title="تحدَّ صديقك" />);
    expect(screen.getByTestId('link')).toBeTruthy();
    expect(screen.getByText('تحدَّ صديقك')).toBeTruthy();
    expect(screen.getByText('يلعب أسئلتك نفسها')).toBeTruthy();
    expect(flatStyle(screen.getByTestId('link').props.style).borderTopWidth).toBeGreaterThan(0);
  });

  it('is a button whose label joins the title and the subtitle with an Arabic comma', async () => {
    await renderUi(<CardLink onPress={() => undefined} subtitle="يلعب أسئلتك" title="تحدَّ صديقك" />);
    expect(screen.getByRole('button', { name: 'تحدَّ صديقك، يلعب أسئلتك' })).toBeTruthy();
  });

  it('calls back once when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<CardLink onPress={onPress} subtitle="s" title="t" />);
    await fireEvent.press(screen.getByRole('button', { name: 't، s' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses an English comma and LTR in English', async () => {
    await renderUi(<CardLink onPress={() => undefined} subtitle="Plays your questions" title="Challenge a friend" />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Challenge a friend, Plays your questions' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'CardLink.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
