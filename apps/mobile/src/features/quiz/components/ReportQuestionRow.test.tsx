import { fireEvent, screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { ReportQuestionRow } from './ReportQuestionRow';

describe('ReportQuestionRow', () => {
  it('is a button labelled with the report line', async () => {
    await renderUi(<ReportQuestionRow onReport={() => undefined} />);
    expect(screen.getByRole('button', { name: 'أبلغ عن خطأ في السؤال' })).toBeTruthy();
  });

  it('calls onReport when pressed', async () => {
    const onReport = jest.fn();
    await renderUi(<ReportQuestionRow onReport={onReport} testID="report" />);
    fireEvent.press(screen.getByTestId('report'));
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it('is at least 44 pt tall', async () => {
    await renderUi(<ReportQuestionRow onReport={() => undefined} testID="report" />);
    expect(flatStyle(screen.getByTestId('report').props.style).minHeight).toBeGreaterThanOrEqual(44);
  });
});
