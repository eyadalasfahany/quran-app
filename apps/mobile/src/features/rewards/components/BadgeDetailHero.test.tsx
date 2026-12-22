import { renderUi } from '../../../../jest/render-ui';

import { BadgeDetailHero } from './BadgeDetailHero';

const base = {
  art: 'mushaf' as const,
  tier: 'gold' as const,
  hiddenMark: '؟',
  groupLine: 'وسام القرآن · ذهبي',
  title: 'FIXTURE title',
  description: 'FIXTURE description',
};

/** The dots sit in a view hidden from accessibility, so the queries must include hidden elements. */
const HIDDEN = { includeHiddenElements: true } as const;

describe('BadgeDetailHero', () => {
  it('shows the group pill, the title, the description, the tier dots and the date when earned', async () => {
    const screen = await renderUi(
      <BadgeDetailHero {...base} earned earnedLine="حصلت عليه في ١٨ ديسمبر ٢٠٢٦" medalState="earned" testID="hero" />,
    );
    expect(screen.getByText('وسام القرآن · ذهبي')).toBeTruthy();
    expect(screen.getByText('FIXTURE title')).toBeTruthy();
    expect(screen.getByText('FIXTURE description')).toBeTruthy();
    expect(screen.getByText('حصلت عليه في ١٨ ديسمبر ٢٠٢٦')).toBeTruthy();
    expect(screen.getAllByTestId(/-on$/, HIDDEN).length).toBeGreaterThan(0);
  });

  it('shows no dots and no date for a locked badge', async () => {
    const screen = await renderUi(<BadgeDetailHero {...base} earned={false} earnedLine={null} medalState="locked" />);
    expect(screen.queryByTestId(/-on$/, HIDDEN)).toBeNull();
    expect(screen.queryByText(/حصلت عليه/)).toBeNull();
  });

  it('renders in English', async () => {
    const screen = await renderUi(
      <BadgeDetailHero {...base} earned={false} earnedLine={null} groupLine="Quran badge · Gold" medalState="locked" />,
      { locale: 'en' },
    );
    expect(screen.getByText('Quran badge · Gold')).toBeTruthy();
  });
});
