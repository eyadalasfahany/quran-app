import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PlayedQuestionCard } from './PlayedQuestionCard';
import type { PlayedQuestionView, RoomPlayerView } from './types';

const OMAR: RoomPlayerView = { seat: 1, icon: 'crescent', name: 'عمر', isMe: true };
const PALM: RoomPlayerView = { seat: 2, icon: 'palm', name: null, isMe: false };
const QUESTION: PlayedQuestionView = {
  number: 3,
  text: 'سؤال تجريبي — ليس سؤالًا دينيًا',
  options: [
    { position: 0, text: 'خيار تجريبي أ', right: false, players: [] },
    { position: 1, text: 'خيار تجريبي ب', right: true, players: [OMAR] },
  ],
  silent: [PALM],
};

describe('PlayedQuestionCard', () => {
  it('says the number, the question, the right option and who chose what', async () => {
    await renderUi(<PlayedQuestionCard question={QUESTION} testID="card" />);
    expect(screen.getByText('السؤال ٣')).toBeTruthy();
    expect(screen.getByRole('header', { name: QUESTION.text })).toBeTruthy();
    expect(screen.getByLabelText('خيار تجريبي ب، الإجابة الصحيحة، اختارها: عمر')).toBeTruthy();
    expect(screen.getByLabelText('خيار تجريبي أ')).toBeTruthy();
    expect(screen.getByLabelText('لم يُجب، النخلة')).toBeTruthy();
  });

  it('keeps every player when many chose one option', async () => {
    const players = (['crescent', 'star', 'palm', 'compass', 'sun', 'pen'] as const).map((icon, index) => ({ seat: index + 1, icon, name: null, isMe: false }));
    await renderUi(<PlayedQuestionCard question={{ ...QUESTION, options: [{ position: 0, text: 'خيار تجريبي أ', right: true, players }], silent: [] }} testID="card" />);
    for (const { seat } of players) {
      expect(screen.getByTestId(`card-option-0-members-${seat}`, { includeHiddenElements: true })).toBeTruthy();
    }
    expect(screen.queryByTestId('card-silent')).toBeNull();
  });

  it('reads English around the Arabic question', async () => {
    await renderUi(<PlayedQuestionCard question={QUESTION} />, { locale: 'en' });
    expect(screen.getByText('Question 3')).toBeTruthy();
  });
});
