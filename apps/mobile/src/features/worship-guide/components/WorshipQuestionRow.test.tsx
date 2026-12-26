import { fireEvent, screen } from '@testing-library/react-native';

import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { WorshipQuestionRow } from './WorshipQuestionRow';

// Fixture passages and page only. The title comes from the locale file, as in the app.
jest.mock('../data/questionTexts', () => ({
  QUESTION_TEXTS: {
    perfume: {
      page: { title: 'FIXTURE page title', url: 'https://binbaz.org.sa/fatwas/fixture' },
      passages: [{ arabic: 'FIXTURE passage 1 — not a ruling' }, { arabic: 'FIXTURE passage 2 — not a ruling', gap: true }],
    },
  },
}));

const TITLE = ar.worshipGuide.questions.perfume;

describe('WorshipQuestionRow', () => {
  it('shows the question as a closed button, with its title', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" />);

    const header = screen.getByRole('button', { name: TITLE });
    expect(header).toHaveProp('accessibilityState', { expanded: false });
    expect(screen.getByTestId('worship-question-perfume')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-question-perfume-body')).toBeNull();
  });

  it('opens to show its passages and source, and closes again', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" />);

    await fireEvent.press(screen.getByRole('button', { name: TITLE }));
    expect(screen.getByRole('button', { name: TITLE })).toHaveProp('accessibilityState', { expanded: true });
    expect(screen.getByText('FIXTURE passage 1 — not a ruling')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE passage 2 — not a ruling')).toBeOnTheScreen();
    expect(screen.getByText('المصدر: ابن باز، «FIXTURE page title»، موقع الشيخ ابن باز')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: TITLE }));
    expect(screen.getByRole('button', { name: TITLE })).toHaveProp('accessibilityState', { expanded: false });
    expect(screen.queryByText('FIXTURE passage 1 — not a ruling')).toBeNull();
  });

  it('keeps its open state on its own', async () => {
    await renderUi(
      <>
        <WorshipQuestionRow id="perfume" testID="fixture-row-a" />
        <WorshipQuestionRow id="perfume" testID="fixture-row-b" />
      </>,
    );

    await fireEvent.press(screen.getByTestId('fixture-row-a-header'));
    expect(screen.getByTestId('fixture-row-a-body')).toBeOnTheScreen();
    expect(screen.queryByTestId('fixture-row-b-body')).toBeNull();
  });

  it('shows the English title and the Arabic note when open in English', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" />, { locale: 'en' });

    await fireEvent.press(screen.getByRole('button', { name: en.worshipGuide.questions.perfume }));
    expect(screen.getByText('Arabic source text')).toBeOnTheScreen();
    expect(screen.getByText('Source: Ibn Baz, “FIXTURE page title” (binbaz.org.sa)')).toBeOnTheScreen();
  });

  it('sets the passages to right-to-left writing', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" />);

    await fireEvent.press(screen.getByRole('button', { name: TITLE }));
    const style = flatStyle(screen.getByTestId('worship-question-perfume-passages-0').props.style);
    expect(style.writingDirection).toBe('rtl');
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" testID="fixture-question" />);

    expect(screen.getByTestId('fixture-question')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipQuestionRow.tsx')).toEqual([]);
  });

  it('opens at once when a deep link asks for it', async () => {
    await renderUi(<WorshipQuestionRow id="perfume" initiallyOpen />);

    expect(screen.getByRole('button', { name: TITLE }).props.accessibilityState).toMatchObject({ expanded: true });
  });
});
