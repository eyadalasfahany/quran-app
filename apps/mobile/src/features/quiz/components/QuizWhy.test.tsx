import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizWhy } from './QuizWhy';

const EXPLANATION = 'نص التوضيح كما ورد في المصدر';

describe('QuizWhy', () => {
  it('renders nothing when there is no explanation and no verse', async () => {
    await renderUi(<QuizWhy explanation={null} onOpenVerse={() => undefined} testID="why" verseKey={null} />);
    expect(screen.queryByTestId('why')).toBeNull();
    expect(screen.queryByText('لماذا هذه الإجابة؟')).toBeNull();
  });

  it('shows the explanation card with its title and no verse row without a verse', async () => {
    await renderUi(<QuizWhy explanation={EXPLANATION} onOpenVerse={() => undefined} testID="why" verseKey={null} />);
    expect(screen.getByText('لماذا هذه الإجابة؟')).toBeTruthy();
    expect(screen.getByText(EXPLANATION)).toBeTruthy();
    expect(screen.queryByTestId('why-verse')).toBeNull();
  });

  it('shows only the verse row when there is no explanation', async () => {
    await renderUi(<QuizWhy explanation={null} onOpenVerse={() => undefined} testID="why" verseKey="2:255" />);
    expect(screen.queryByTestId('why-explanation')).toBeNull();
    expect(screen.getByText('الآية وتفسيرها')).toBeTruthy();
  });

  it('opens the verse with its key when the row is pressed', async () => {
    const onOpenVerse = jest.fn();
    await renderUi(<QuizWhy explanation={null} onOpenVerse={onOpenVerse} testID="why" verseKey="2:255" />);
    fireEvent.press(screen.getByTestId('why-verse'));
    expect(onOpenVerse).toHaveBeenCalledWith('2:255');
  });

  it('shows the explanation source under the text when there is one', async () => {
    await renderUi(
      <QuizWhy explanation={EXPLANATION} explanationSource="المصدر" onOpenVerse={() => undefined} verseKey={null} />,
    );
    expect(screen.getByText('المصدر')).toBeTruthy();
  });
});
