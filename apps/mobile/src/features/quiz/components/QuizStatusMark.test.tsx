import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { QuizStatusMark } from './QuizStatusMark';

describe('QuizStatusMark', () => {
  it('draws a brand disc for a right answer', async () => {
    const right = await renderUi(<QuizStatusMark state="right" testID="mark" />);
    expect(flatStyle(right.getByTestId('mark', { includeHiddenElements: true }).props.style)).toMatchObject({ backgroundColor: themes.light.colors.brand });
  });

  it('draws a danger disc for a wrong answer', async () => {
    const wrong = await renderUi(<QuizStatusMark state="wrong" testID="mark" />);
    expect(flatStyle(wrong.getByTestId('mark', { includeHiddenElements: true }).props.style)).toMatchObject({ backgroundColor: themes.light.colors.danger });
  });

  it('draws an empty gold ring for a new question, with no fill', async () => {
    const view = await renderUi(<QuizStatusMark state="new" testID="mark" />);
    const style = flatStyle(view.getByTestId('mark', { includeHiddenElements: true }).props.style);
    expect(style.borderColor).toBe(themes.light.colors.goldBright);
    expect(style.backgroundColor).toBeUndefined();
  });

  it('is hidden from screen readers (the row says the state in words)', async () => {
    const view = await renderUi(<QuizStatusMark state="right" testID="mark" />);
    expect(view.getByTestId('mark', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });

  it('takes a size and keeps the disc round', async () => {
    const view = await renderUi(<QuizStatusMark size={40} state="wrong" testID="mark" />);
    expect(flatStyle(view.getByTestId('mark', { includeHiddenElements: true }).props.style)).toMatchObject({ borderRadius: 20, height: 40, width: 40 });
  });
});
