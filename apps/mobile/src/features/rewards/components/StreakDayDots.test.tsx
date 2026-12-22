import { renderUi } from '../../../../jest/render-ui';

import { StreakDayDots } from './StreakDayDots';

describe('StreakDayDots', () => {
  it('labels a reading streak by its words and skips the days with no state', async () => {
    const screen = await renderUi(<StreakDayDots states={['today', 'read', 'makeup']} streak="reading" testID="dots" />);
    expect(screen.getByRole('image', { name: 'اليوم، قرأت، عوّضت قبل الظهر' })).toBeTruthy();
  });

  it('labels Azkar days with «أتممت» and «لم تتم», never the reading words', async () => {
    const screen = await renderUi(<StreakDayDots states={['read', 'missed', 'none']} streak="azkar" testID="dots" />);
    expect(screen.getByRole('image', { name: 'أتممت، لم تتم' })).toBeTruthy();
  });

  it('never names a day with no state as missed', async () => {
    const screen = await renderUi(<StreakDayDots states={['none', 'missed']} streak="reading" testID="dots" />);
    expect(screen.getByRole('image', { name: 'لم تقرأ' })).toBeTruthy();
  });

  it('renders in English', async () => {
    const screen = await renderUi(<StreakDayDots states={['read', 'missed']} streak="reading" testID="dots" />, { locale: 'en' });
    expect(screen.getByRole('image', { name: 'Read, Not read' })).toBeTruthy();
  });
});
