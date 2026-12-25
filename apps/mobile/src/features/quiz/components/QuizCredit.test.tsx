import { Linking } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizCredit } from './QuizCredit';

describe('QuizCredit', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('says where the question comes from, with the source name as a link', async () => {
    await renderUi(<QuizCredit questionKey="al-fatiha/1/1" testID="credit" />);
    expect(screen.getByText(/هذا السؤال وإجابته من/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'الدرر السنية' })).toBeTruthy();
  });

  it('opens dorar.net when the link is pressed', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderUi(<QuizCredit questionKey="al-fatiha/1/1" />);
    fireEvent.press(screen.getByRole('link', { name: 'الدرر السنية' }));
    expect(open).toHaveBeenCalledWith('https://dorar.net');
  });

  it('reads in English', async () => {
    await renderUi(<QuizCredit questionKey="al-fatiha/1/1" />, { locale: 'en' });
    expect(screen.getByRole('link', { name: 'Al-Durar Al-Saniyya' })).toBeTruthy();
  });

  it('names the second bank for its questions, and opens its page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderUi(<QuizCredit questionKey="iman/quran-basic-001" />);
    fireEvent.press(screen.getByRole('link', { name: 'تطبيق تحدي الإيمان' }));
    expect(open).toHaveBeenCalledWith('https://ramyelshabory.github.io/islamic-quiz-game/');
    expect(screen.queryByText(/الدرر السنية/)).toBeNull();
  });
});
