// The opening line of an answer: its wording from the answer's data, in Arabic and English (ADR 0127).
import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSection } from '../api/fiqh-api';

import { FiqhOpeningLine } from './FiqhOpeningLine';

type Branch = FiqhSection['branch'];

// Placeholder sections: only the branch, the status and a quote count are set, no text.
function section(branch: Branch, status: 'answered' | 'none', quoteCount = status === 'answered' ? 1 : 0): FiqhSection {
  return {
    branch,
    status,
    quotes: Array.from({ length: quoteCount }, (_, index) => ({ number: index + 1 })),
  } as unknown as FiqhSection;
}

describe('FiqhOpeningLine', () => {
  describe('detailed answer', () => {
    it('says every searched source had a text when all were found', async () => {
      await renderUi(<FiqhOpeningLine mode="detailed" sections={[section('hanafi', 'answered'), section('fatwas', 'answered')]} />);

      expect(
        screen.getByText('بحثتُ لك في كتب الحنفية والفتاوى، ووجدتُ في كلٍّ منها نصًا في سؤالك. إليك ما وجدته:'),
      ).toBeOnTheScreen();
    });

    it('names the sources that had a text and the ones that had none, when some were found', async () => {
      await renderUi(
        <FiqhOpeningLine
          mode="detailed"
          sections={[section('hanafi', 'answered'), section('maliki', 'none'), section('fatwas', 'answered')]}
        />,
      );

      expect(
        screen.getByText(
          'بحثتُ لك في كتب الحنفية، كتب المالكية والفتاوى. وجدتُ نصوصًا في كتب الحنفية والفتاوى، ولم أجد نصًا صريحًا في كتب المالكية. إليك ما وجدته:',
        ),
      ).toBeOnTheScreen();
    });

    it('says no source had an explicit text when none was found', async () => {
      await renderUi(<FiqhOpeningLine mode="detailed" sections={[section('hanafi', 'none'), section('fatwas', 'none')]} />);

      expect(
        screen.getByText('بحثتُ لك في كتب الحنفية والفتاوى، فلم أجد نصًا صريحًا في سؤالك. هذه أقرب المواضع إليه:'),
      ).toBeOnTheScreen();
    });

    it('reads in English', async () => {
      await renderUi(
        <FiqhOpeningLine
          mode="detailed"
          sections={[section('hanafi', 'answered'), section('maliki', 'none'), section('fatwas', 'answered')]}
        />,
        { locale: 'en' },
      );

      expect(
        screen.getByText(
          'I searched the Hanafi books, the Maliki books and fatwas for you. I found texts in the Hanafi books and fatwas, but no explicit text in the Maliki books. Here is what I found:',
        ),
      ).toBeOnTheScreen();
    });

    it('reads the all-found and none-found wording in English', async () => {
      const view = await renderUi(
        <FiqhOpeningLine mode="detailed" sections={[section('hanafi', 'answered'), section('fatwas', 'answered')]} />,
        { locale: 'en' },
      );
      expect(
        view.getByText('I searched the Hanafi books and fatwas for you and found a text on your question in each. Here is what I found:'),
      ).toBeOnTheScreen();

      await view.rerender(<FiqhOpeningLine mode="detailed" sections={[section('hanafi', 'none'), section('fatwas', 'none')]} />);
      expect(
        view.getByText(
          'I searched the Hanafi books and fatwas for you but found no explicit text on your question. These are the nearest places:',
        ),
      ).toBeOnTheScreen();
    });
  });

  describe('fast answer', () => {
    it('introduces the closest passages when at least one quote exists', async () => {
      await renderUi(<FiqhOpeningLine mode="fast" sections={[section('hanafi', 'answered', 2), section('fatwas', 'none')]} />);

      expect(screen.getByText('إليك أقرب ما وجدته في الكتب والفتاوى، ومعه أدلته:')).toBeOnTheScreen();
    });

    it('says no explicit text was found when no section has a quote', async () => {
      await renderUi(<FiqhOpeningLine mode="fast" sections={[section('hanafi', 'none'), section('fatwas', 'none')]} />);

      expect(screen.getByText('بحثتُ لك في الكتب والفتاوى، فلم أجد نصًا صريحًا في سؤالك.')).toBeOnTheScreen();
    });

    it('reads the fast wording in English', async () => {
      const view = await renderUi(
        <FiqhOpeningLine mode="fast" sections={[section('hanafi', 'answered', 1), section('fatwas', 'none')]} />,
        { locale: 'en' },
      );
      expect(view.getByText('Here is the closest I found in the books and fatwas, with its evidence:')).toBeOnTheScreen();

      await view.rerender(<FiqhOpeningLine mode="fast" sections={[section('hanafi', 'none')]} />);
      expect(
        view.getByText('I searched the books and fatwas for you but found no explicit text on your question.'),
      ).toBeOnTheScreen();
    });
  });

  it('is a text for screen readers', async () => {
    const view = await renderUi(<FiqhOpeningLine mode="fast" sections={[section('hanafi', 'answered', 1)]} testID="opening" />);

    expect(view.getByTestId('opening')).toHaveProp('accessibilityRole', 'text');
  });

  it('renders nothing when the answer has no sections', async () => {
    const view = await renderUi(<FiqhOpeningLine mode="detailed" sections={[]} testID="opening" />);

    expect(view.queryByTestId('opening')).toBeNull();
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'FiqhOpeningLine.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
