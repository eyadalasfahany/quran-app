import { fireEvent, screen, within } from '@testing-library/react-native';

import ar from '@/core/i18n/locales/ar.json';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { WorshipQuestionList } from './WorshipQuestionList';

// Fixture passages and pages only. The titles come from the locale file, as in the app.
jest.mock('../data/questionTexts', () => ({
  QUESTION_TEXTS: {
    perfume: {
      page: { title: 'FIXTURE page title 1', url: 'https://binbaz.org.sa/fatwas/fixture-1' },
      passages: [{ arabic: 'FIXTURE passage 1 — not a ruling' }],
    },
    soap: {
      page: { title: 'FIXTURE page title 2', url: 'https://binbaz.org.sa/fatwas/fixture-2' },
      passages: [{ arabic: 'FIXTURE passage 2 — not a ruling' }],
    },
  },
}));

describe('WorshipQuestionList', () => {
  it('shows a row for each question, in order, in one group', async () => {
    await renderUi(<WorshipQuestionList questions={['perfume', 'soap']} />);

    expect(screen.getByTestId('worship-questions')).toBeOnTheScreen();
    expect(screen.getByTestId('worship-questions-group')).toBeOnTheScreen();
    expect(within(screen.getByTestId('worship-questions-perfume')).getByText(ar.worshipGuide.questions.perfume)).toBeOnTheScreen();
    expect(within(screen.getByTestId('worship-questions-soap')).getByText(ar.worshipGuide.questions.soap)).toBeOnTheScreen();
    expect(screen.getAllByTestId('v2-list-divider')).toHaveLength(1);
  });

  it('shows the label above the group when one is given', async () => {
    await renderUi(<WorshipQuestionList label="FIXTURE label" questions={['perfume']} />);

    expect(screen.getByText('FIXTURE label')).toBeOnTheScreen();
  });

  it('shows no label when none is given', async () => {
    await renderUi(<WorshipQuestionList questions={['perfume']} />);

    expect(screen.queryByTestId('prayer-guide-section-label')).toBeNull();
  });

  it('opens a question from the list', async () => {
    await renderUi(<WorshipQuestionList questions={['perfume']} />);

    expect(screen.queryByText('FIXTURE passage 1 — not a ruling')).toBeNull();
    await fireEvent.press(screen.getByTestId('worship-questions-perfume-header'));
    expect(screen.getByText('FIXTURE passage 1 — not a ruling')).toBeOnTheScreen();
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipQuestionList questions={['perfume']} testID="fixture-questions" />);

    expect(screen.getByTestId('fixture-questions')).toBeOnTheScreen();
    expect(screen.getByTestId('fixture-questions-perfume')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipQuestionList.tsx')).toEqual([]);
  });
});
