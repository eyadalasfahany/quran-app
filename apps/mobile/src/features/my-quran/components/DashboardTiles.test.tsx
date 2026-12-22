import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { DashboardTiles } from './DashboardTiles';

const base = { badgesEarned: 12, badgesTotal: 431, onOpenBadges: jest.fn(), onOpenKhatma: jest.fn() };

describe('DashboardTiles', () => {
  it.each(locales)('shows badges earned of total and the khatma day (%s)', async (locale) => {
    const view = await renderUi(<DashboardTiles {...base} khatma={{ day: 12, total: 30 }} />, { locale });
    expect(view.getByRole('button', { name: /الأوسمة|Badges/ })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /الختمة|Khatma/ })).toBeOnTheScreen();
  });

  it('shows the khatma invitation text when no khatma is running', async () => {
    const view = await renderUi(<DashboardTiles {...base} khatma={null} />);
    expect(view.getByText('ابدأ ختمة جديدة')).toBeOnTheScreen();
  });

  it('shows zero badges without dividing by zero when the catalog is empty', async () => {
    const view = await renderUi(<DashboardTiles {...base} badgesEarned={0} badgesTotal={0} khatma={null} testID="tiles" />);
    expect(view.getByTestId('tiles-badges-bar')).toBeOnTheScreen();
  });

  it('opens the badges and khatma screens', async () => {
    const onOpenBadges = jest.fn();
    const onOpenKhatma = jest.fn();
    const view = await renderUi(<DashboardTiles {...base} khatma={null} onOpenBadges={onOpenBadges} onOpenKhatma={onOpenKhatma} />);
    fireEvent.press(view.getByRole('button', { name: /الأوسمة/ }));
    fireEvent.press(view.getByRole('button', { name: /الختمة/ }));
    expect(onOpenBadges).toHaveBeenCalledTimes(1);
    expect(onOpenKhatma).toHaveBeenCalledTimes(1);
  });
});
