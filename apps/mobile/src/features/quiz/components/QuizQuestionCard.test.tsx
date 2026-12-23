import { screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { QuizQuestionCard } from './QuizQuestionCard';

const SHORT = 'كم عدد سور القرآن الكريم؟';
const LONG = 'س'.repeat(200);

describe('QuizQuestionCard', () => {
  it('shows the category and difficulty above the question', async () => {
    const view = await renderUi(<QuizQuestionCard category="التفسير" difficulty={1} text={SHORT} />);
    expect(view.getByText('التفسير · سهل')).toBeTruthy();
    expect(view.getByText(SHORT)).toBeTruthy();
  });

  it('sets a question up to 90 characters at 26 pt', async () => {
    const view = await renderUi(<QuizQuestionCard category="c" difficulty={2} testID="card" text={SHORT} />);
    expect(flatStyle(view.getByTestId('card-text').props.style).fontSize).toBe(26);
  });

  it('sets a longer question at 22 pt', async () => {
    const view = await renderUi(<QuizQuestionCard category="c" difficulty={2} testID="card" text={LONG} />);
    expect(flatStyle(view.getByTestId('card-text').props.style).fontSize).toBe(22);
  });

  it('keeps the stored text as it is and lays it out right to left', async () => {
    const spaced = '  نص  بمسافات  ';
    const view = await renderUi(<QuizQuestionCard category="c" difficulty={1} testID="card" text={spaced} />);
    const node = view.getByTestId('card-text');
    expect(node.props.children).toBe(spaced);
    expect(flatStyle(node.props.style)).toMatchObject({ textAlign: 'right', writingDirection: 'rtl' });
  });

  it('takes its own eyebrow line when one is given', async () => {
    const view = await renderUi(<QuizQuestionCard category="c" difficulty={1} eyebrow="آخر إجابة: اليوم" text={SHORT} />);
    expect(view.getByText('آخر إجابة: اليوم')).toBeTruthy();
  });

  it('reads the English difficulty in the English app', async () => {
    const view = await renderUi(<QuizQuestionCard category="Tafsir" difficulty={3} text="Q?" />, { locale: 'en' });
    expect(view.getByText('Tafsir · Hard')).toBeTruthy();
  });
});

describe('QuizQuestionCard alignment', () => {
  // React Native flips left and right under RTL, so the stored text pins its own direction in both languages.
  it.each(['ar', 'en'] as const)('keeps the question on the physical right in %s', async (locale) => {
    await renderUi(<QuizQuestionCard category="التفسير" difficulty={1} testID="card" text="كم عدد سور القرآن الكريم؟" />, { locale });
    expect(flatStyle(screen.getByTestId('card-text').props.style)).toMatchObject({ direction: 'ltr', textAlign: 'right', writingDirection: 'rtl' });
  });

  it('is larger and centred on an iPad', async () => {
    await renderUi(<QuizQuestionCard category="التفسير" difficulty={1} large testID="card" text="كم عدد سور القرآن الكريم؟" />);
    expect(flatStyle(screen.getByTestId('card-text').props.style)).toMatchObject({ fontSize: 40, textAlign: 'center' });
  });
});
