import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { QuizOption as QuizOptionData } from '../data/types';

import { QuizOptions } from './QuizOptions';

// Stored out of order on purpose: the group keeps the pack's position order.
const OPTIONS: QuizOptionData[] = [
  { position: 2, text: 'الخيار الثالث', isRight: false },
  { position: 0, text: 'الخيار الأول', isRight: false },
  { position: 1, text: 'الخيار الثاني', isRight: true },
];

describe('QuizOptions', () => {
  it('is a radio group, in position order', async () => {
    await renderUi(<QuizOptions options={OPTIONS} revealed={false} selected={null} testID="group" />);
    expect(screen.getByTestId('group').props.accessibilityRole).toBe('radiogroup');
    const labels = screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel);
    expect(labels).toEqual(['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث']);
  });

  it('calls onSelect with the position of the option pressed', async () => {
    const onSelect = jest.fn();
    await renderUi(<QuizOptions onSelect={onSelect} options={OPTIONS} revealed={false} selected={null} />);
    fireEvent.press(screen.getByRole('radio', { name: 'الخيار الثاني' }));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('marks the option being weighed as checked before the answer', async () => {
    await renderUi(<QuizOptions onSelect={() => undefined} options={OPTIONS} revealed={false} selected={0} />);
    expect(screen.getByRole('radio', { name: 'الخيار الأول، مختارة' }).props.accessibilityState.checked).toBe(true);
  });

  it('after a wrong answer: the right option is marked right and the reader’s choice wrong', async () => {
    await renderUi(<QuizOptions options={OPTIONS} revealed selected={0} />);
    expect(screen.getByRole('radio', { name: 'الخيار الثاني، إجابة صحيحة' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'الخيار الأول، إجابة خاطئة' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'الخيار الثالث' }).props.accessibilityState.checked).toBe(false);
  });

  it('after a right answer the reader’s choice is the right one, marked as theirs', async () => {
    await renderUi(<QuizOptions options={OPTIONS} revealed selected={1} />);
    expect(screen.getByText('إجابتك صحيحة')).toBeTruthy();
  });

  it('does nothing when pressed after the answer is revealed', async () => {
    const onSelect = jest.fn();
    await renderUi(<QuizOptions onSelect={onSelect} options={OPTIONS} revealed selected={0} />);
    fireEvent.press(screen.getByRole('radio', { name: 'الخيار الثالث' }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});
