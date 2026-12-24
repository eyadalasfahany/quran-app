import { screen } from '@testing-library/react-native';

import { renderUi, locales } from '../../../../jest/render-ui';

import { HadithCoverFan, type FanCover } from './HadithCoverFan';

const COVERS: [FanCover, FanCover, FanCover] = [
  { slug: 'muslim', title: '[عنوان الأول]' },
  { slug: 'abudawud', title: '[عنوان الثاني]' },
  { slug: 'bukhari', title: '[عنوان الثالث]' },
];

describe('HadithCoverFan', () => {
  it.each(locales)('renders the three covers in %s', async (locale) => {
    await renderUi(<HadithCoverFan covers={COVERS} />, { locale });
    expect(screen.getByTestId('hadith-cover-fan-left', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-cover-fan-right', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-cover-fan-front', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('is decorative: hidden from the screen reader', async () => {
    await renderUi(<HadithCoverFan covers={COVERS} />);
    expect(screen.getByTestId('hadith-cover-fan', { includeHiddenElements: true })).toHaveProp('accessibilityElementsHidden', true);
    expect(screen.queryAllByRole('image')).toHaveLength(0);
  });

  it('places the front cover last in the order given', async () => {
    await renderUi(<HadithCoverFan covers={COVERS} />);
    expect(screen.getByTestId('hadith-cover-fan-front-title', { includeHiddenElements: true })).toHaveTextContent('[عنوان الثالث]');
  });

  it.each([
    ['ar', '-8deg'],
    ['en', '8deg'],
  ] as const)('leans the covers behind outward in %s', async (locale, endTilt) => {
    const view = await renderUi(<HadithCoverFan covers={COVERS} />, { locale });
    // The first cover sits at the end edge: the left in Arabic, the right in English.
    expect(JSON.stringify(view.toJSON()).match(/"rotate":"[^"]+"/)?.[0]).toBe(`"rotate":"${endTilt}"`);
  });

  it('renders a neutral cover for a null slug', async () => {
    await renderUi(<HadithCoverFan covers={[{ slug: null, title: null }, { slug: null, title: null }, { slug: null, title: null }]} />);
    expect(screen.getByTestId('hadith-cover-fan-front', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
