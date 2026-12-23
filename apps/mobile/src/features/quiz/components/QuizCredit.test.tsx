import { Linking } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { DORAR_URL, QuizCredit } from './QuizCredit';

describe('QuizCredit', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('says where the question comes from, with the source name as a link', async () => {
    await renderUi(<QuizCredit testID="credit" />);
    expect(screen.getByText(/هذا السؤال وإجابته من/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'الدرر السنية' })).toBeTruthy();
  });

  it('opens dorar.net when the link is pressed', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderUi(<QuizCredit />);
    fireEvent.press(screen.getByRole('link', { name: 'الدرر السنية' }));
    expect(open).toHaveBeenCalledWith('https://dorar.net');
    expect(DORAR_URL).toBe('https://dorar.net');
  });

  it('reads in English', async () => {
    await renderUi(<QuizCredit />, { locale: 'en' });
    expect(screen.getByRole('link', { name: 'Al-Durar Al-Saniyya' })).toBeTruthy();
  });
});
