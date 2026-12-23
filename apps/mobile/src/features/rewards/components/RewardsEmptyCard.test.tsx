import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RewardsEmptyCard } from './RewardsEmptyCard';

describe('RewardsEmptyCard', () => {
  it('shows the title, the body and the action, and runs the action when pressed', async () => {
    const onAction = jest.fn();
    const screen = await renderUi(
      <RewardsEmptyCard action="ابدأ القراءة" body="اقرأ صفحة واحدة لتفتح أول وسام" onAction={onAction} testID="empty" title="أول وسام على بعد صفحة" />,
    );
    expect(screen.getByText('أول وسام على بعد صفحة')).toBeTruthy();
    expect(screen.getByText('اقرأ صفحة واحدة لتفتح أول وسام')).toBeTruthy();
    fireEvent.press(screen.getByText('ابدأ القراءة'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('renders in English', async () => {
    const screen = await renderUi(
      <RewardsEmptyCard action="Start reading" body="Read one page" onAction={jest.fn()} title="First badge one page away" />,
      { locale: 'en' },
    );
    expect(screen.getByText('First badge one page away')).toBeTruthy();
  });
});
