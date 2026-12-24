import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { LockedQuestionNote } from './LockedQuestionNote';

describe('LockedQuestionNote', () => {
  it('says the reader waits for the next question, with the rule of the fastest mode', async () => {
    await renderUi(<LockedQuestionNote line="النقطة لأول إجابة صحيحة، ولكل لاعب محاولة واحدة." testID="note" title="انتظر السؤال التالي" />);
    expect(screen.getByRole('header', { name: 'انتظر السؤال التالي' })).toBeTruthy();
    expect(screen.getByText('النقطة لأول إجابة صحيحة، ولكل لاعب محاولة واحدة.')).toBeTruthy();
  });

  it('keeps its text in English', async () => {
    await renderUi(<LockedQuestionNote line="One try each." title="Wait for the next question" />, { locale: 'en' });
    expect(screen.getByText('One try each.')).toBeTruthy();
  });
});
