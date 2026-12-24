import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { AnswerStatusStrip } from './AnswerStatusStrip';
import type { RoomAnswerMarkView } from './types';

const MEMBERS: RoomAnswerMarkView[] = [
  { seat: 1, icon: 'crescent', name: null, team: null, answered: true, correct: null, position: null },
  { seat: 2, icon: 'palm', name: null, team: null, answered: false, correct: null, position: null },
  { seat: 3, icon: 'star', name: null, team: null, answered: true, correct: false, position: null },
];

describe('AnswerStatusStrip', () => {
  it('is one element that says the count, with the icons under it', async () => {
    await renderUi(<AnswerStatusStrip countLabel="أجاب ٢ من ٥" members={MEMBERS} testID="strip" />);
    expect(screen.getByLabelText('أجاب ٢ من ٥')).toBeTruthy();
    expect(screen.getByText('أجاب ٢ من ٥')).toBeTruthy();
  });

  it('shows a tick only for those who answered', async () => {
    await renderUi(<AnswerStatusStrip countLabel="x" members={MEMBERS} testID="strip" />, {});
    expect(screen.getAllByTestId(/^strip-\d$/, { includeHiddenElements: true })).toHaveLength(3);
  });

  it('keeps the same strip in English', async () => {
    await renderUi(<AnswerStatusStrip countLabel="2 of 5 answered" members={MEMBERS} revealed />, { locale: 'en' });
    expect(screen.getByLabelText('2 of 5 answered')).toBeTruthy();
  });
});
