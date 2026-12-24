import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { NoAnswerLine } from './NoAnswerLine';

const MEMBERS = [
  { seat: 2, icon: 'palm' as const, name: null },
  { seat: 3, icon: 'star' as const, name: 'سارة' },
];

describe('NoAnswerLine', () => {
  it('names who did not answer, by the icon when there is no name', async () => {
    await renderUi(<NoAnswerLine members={MEMBERS} surface="#ffffff" />);
    expect(screen.getByText('لم يُجب')).toBeTruthy();
    expect(screen.getByLabelText('لم يُجب، النخلة، سارة')).toBeTruthy();
  });

  it('draws nothing when everyone answered', async () => {
    await renderUi(<NoAnswerLine members={[]} surface="#ffffff" />);
    expect(screen.queryByTestId('no-answer-line')).toBeNull();
  });

  it('speaks English', async () => {
    await renderUi(<NoAnswerLine members={MEMBERS.slice(0, 1)} surface="#ffffff" />, { locale: 'en' });
    expect(screen.getByLabelText(/^No answer, /)).toBeTruthy();
  });
});
