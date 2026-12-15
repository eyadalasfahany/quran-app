import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { physicalSides } from '../../../../jest/hadith-ui-fixtures';
import { themes } from '@/core/theme';
import { maxFontScale } from '@/shared/ui';

import { HadithDetailsPanel } from './HadithDetailsPanel';

const TEST_ID = 'hadith-details-panel';
const COLLECTION = '[اسم المجموعة]';
const BOOK = '[اسم الكتاب]';

function renderPanel(options: { locale?: 'ar' | 'en'; theme?: 'light' | 'sepia' | 'dark' } = {}) {
  return renderUi(
    <HadithDetailsPanel
      bookTitle={BOOK}
      collectionTitle={COLLECTION}
      hadithNumber="2787.2"
    />,
    options,
  );
}

describe('HadithDetailsPanel', () => {
  it.each(locales)('renders in Arabic and English (%s)', async (locale) => {
    await renderPanel({ locale });
    expect(screen.getByTestId(`${TEST_ID}-title`)).toHaveTextContent(locale === 'ar' ? 'المصدر والتفاصيل' : 'Source and details');
  });

  it('shows the title and three labelled rows in order', async () => {
    await renderPanel();
    expect(screen.getByRole('header', { name: 'المصدر والتفاصيل' })).toBeOnTheScreen();
    expect(screen.getByTestId(`${TEST_ID}-label-collection`)).toHaveTextContent('المجموعة');
    expect(screen.getByTestId(`${TEST_ID}-label-book`)).toHaveTextContent('الكتاب');
    expect(screen.getByTestId(`${TEST_ID}-label-number`)).toHaveTextContent('رقم الحديث');
    expect(screen.queryByTestId(`${TEST_ID}-row-source`)).toBeNull();
  });

  it('shows no grade row', async () => {
    await renderPanel();
    expect(screen.queryByText(/درجة/)).toBeNull();
    expect(screen.queryByTestId(`${TEST_ID}-row-grade`)).toBeNull();
  });

  it('formats the number', async () => {
    await renderPanel();
    expect(screen.getByTestId(`${TEST_ID}-value-number`)).toHaveTextContent('٢٧٨٧٫٢');
  });

  it('draws no source footnote', async () => {
    await renderPanel();
    expect(screen.queryByText('المصدر: fawazahmed0/hadith-api')).toBeNull();
    expect(screen.queryByTestId(`${TEST_ID}-row-source`)).toBeNull();
  });


  it('has the v2 card radius 24 and a hairline border', async () => {
    await renderPanel();
    expect(flatStyle(screen.getByTestId(TEST_ID).props.style)).toMatchObject({ borderRadius: 24, borderWidth: 1 });
  });

  it('uses start and end, never left and right', async () => {
    await renderPanel();
    expect(physicalSides(flatStyle(screen.getByTestId(TEST_ID).props.style))).toEqual([]);
  });

  it.each(['light', 'sepia', 'dark'] as const)('reads its colours from the theme (%s)', async (theme) => {
    await renderPanel({ theme });
    expect(flatStyle(screen.getByTestId(TEST_ID).props.style).backgroundColor).toBe(themes[theme].colors.surfaceRaised);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithDetailsPanel.tsx')).toEqual([]);
  });

  it('keeps text scalable and unclipped at the largest size', async () => {
    await renderPanel();
    expect(screen.getByTestId(`${TEST_ID}-title`).props.maxFontSizeMultiplier).toBe(maxFontScale.content);
    expect(flatStyle(screen.getByTestId(TEST_ID).props.style)).not.toHaveProperty('height');
  });


});

describe('HadithDetailsPanel explanations', () => {
  it('shows the explanations in a scroll under the rows', async () => {
    await renderUi(
      <HadithDetailsPanel
        bookTitle={BOOK}
        collectionTitle={COLLECTION}
        explanations={[
          { sourceName: '[اسم مصدر الشرح]', explanation: '[نص الشرح كما ورد]', benefits: null, wordMeanings: null, intro: null },
        ]}
        hadithNumber="2787.2"
      />,
    );
    expect(screen.getByTestId(`${TEST_ID}-explanations`)).toBeOnTheScreen();
    expect(screen.getByText('[اسم مصدر الشرح]')).toBeOnTheScreen();
  });

  it('draws no explanation scroll when there are none', async () => {
    await renderPanel();
    expect(screen.queryByTestId(`${TEST_ID}-explanations`)).toBeNull();
  });
});
