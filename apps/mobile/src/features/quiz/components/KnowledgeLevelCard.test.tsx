import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { useKnowledgeLevel } from '../data/hooks/useKnowledgeLevel';
import { useQuizTotals } from '../data/hooks/useQuizTotals';
import { EMPTY_QUIZ_TOTALS } from '../data/types';

import { KnowledgeLevelCard } from './KnowledgeLevelCard';

jest.mock('../data/hooks/useKnowledgeLevel', () => ({ useKnowledgeLevel: jest.fn() }));
jest.mock('../data/hooks/useQuizTotals', () => ({ useQuizTotals: jest.fn() }));

const counts = { bronze: 5, silver: 3, gold: 2, platinum: 0 };

function level(value: number, fraction = 0.3) {
  jest.mocked(useKnowledgeLevel).mockReturnValue({ level: value, fraction, counts });
}

describe('KnowledgeLevelCard', () => {
  beforeEach(() => {
    jest.mocked(useQuizTotals).mockReturnValue({ ...EMPTY_QUIZ_TOTALS, bestRun: 23 });
  });

  it('shows the level number, its name and what is needed for the next level, on the quiz home', async () => {
    level(4);
    const view = await renderUi(<KnowledgeLevelCard variant="quiz" />);
    expect(view.getByText('المستوى الرابع')).toBeTruthy();
    expect(view.getByText('٤', { includeHiddenElements: true })).toBeTruthy();
    expect(view.getByText('اجمع أوسمة أكثر لتبلغ المستوى الخامس')).toBeTruthy();
    expect(view.getByLabelText('برونزي، ٥')).toBeTruthy();
  });

  it('says every level is reached at level 10', async () => {
    level(10, 1);
    const view = await renderUi(<KnowledgeLevelCard variant="quiz" />);
    expect(view.getByText('بلغت كل المستويات')).toBeTruthy();
  });

  it('on «لوحتي» shows the best result and the «اختبر نفسك» button, which starts the quiz', async () => {
    level(4);
    const onStart = jest.fn();
    const view = await renderUi(<KnowledgeLevelCard onStart={onStart} variant="dashboard" />);
    expect(view.getByText('أفضل نتيجة ٢٣')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: 'اختبر نفسك' }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('draws the ring for the level fraction', async () => {
    level(3, 0.5);
    const view = await renderUi(<KnowledgeLevelCard testID="card" variant="quiz" />);
    expect(view.getByTestId('card-ring', { includeHiddenElements: true })).toBeTruthy();
  });

  it('reads the English level in the English app', async () => {
    level(1, 0);
    await renderUi(<KnowledgeLevelCard variant="quiz" />, { locale: 'en' });
    expect(screen.getByText('Level 1')).toBeTruthy();
  });
});
