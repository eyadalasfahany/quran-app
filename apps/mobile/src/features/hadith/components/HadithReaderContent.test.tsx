import { screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PLACEHOLDER_TEXT, PLACEHOLDER_TEXT_LONG } from '../../../../jest/hadith-ui-fixtures';
import type { HadithReaderData } from '../types';

import type { HadithExplanationView } from './HadithExplanationCard';
import { HadithReaderContent } from './HadithReaderContent';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

const TEXT = 'نَصٌّ تَجْرِيبِيٌّ مُشَكَّلٌ لِلْعَرْضِ فَقَطْ — لَيْسَ حَدِيثًا';

function readerData(over: Partial<HadithReaderData> = {}, hadithNumber = '1234'): HadithReaderData {
  return {
    hadith: {
      resourceId: -1,
      id: 1,
      bookId: 1,
      chapterId: null,
      hadithNumber,
      arabicNumber: null,
      position: 1,
      textAr: PLACEHOLDER_TEXT,
      collection: { slug: 'bukhari', number: 1, titleAr: '[اسم المجموعة]', titleEn: '[Collection name]', attributionAr: '[سطر النسبة]', attributionEn: '[Attribution line]' },
      book: { id: 1, bookNumber: '1', titleAr: '[اسم الكتاب]', titleEn: '[Book name]', position: 1 },
      chapter: null,
      sourceUrl: null,
    },
    previous: { hadithNumber: '1233', bookId: 1, chapterId: null },
    next: { hadithNumber: '1235', bookId: 1, chapterId: null },
    ...over,
  };
}

function renderContent(data: HadithReaderData, over: Partial<{ showHeader: boolean; totalHadith: number | null }> = {}) {
  const callbacks = {
    onToggleSave: jest.fn(),
    onCopy: jest.fn(),
    onShare: jest.fn(),
    onPrevious: jest.fn(),
    onNext: jest.fn(),
    onBack: jest.fn(),
    onFontScale: jest.fn(),
  };
  return renderUi(
    <HadithReaderContent
      data={data}
      saved={false}
      showHeader={over.showHeader ?? true}
      totalHadith={over.totalHadith === undefined ? 5432 : over.totalHadith}
      {...callbacks}
    />,
  ).then(() => callbacks);
}

describe('HadithReaderContent', () => {
  it('shows the reader card with the number label and the text, and no source footnote', async () => {
    await renderContent(readerData());
    expect(screen.getByText('حديث رقم ١٢٣٤')).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-reader-content-card-text')).toHaveTextContent(PLACEHOLDER_TEXT);
    expect(screen.queryByText('[سطر النسبة]')).toBeNull();
    expect(screen.queryByText('المصدر: fawazahmed0/hadith-api')).toBeNull();
  });

  it('shows the pager with the number and the collection total', async () => {
    await renderContent(readerData());
    expect(screen.getByTestId('hadith-reader-content-pager')).toHaveTextContent(/^١٢٣٤ من /);
  });

  it('disables previous at the start and next at the end', async () => {
    const callbacks = await renderContent(readerData({ previous: null, next: null }));
    expect(screen.getByRole('button', { name: 'السابق' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'التالي' })).toBeDisabled();
    await press(screen.getByRole('button', { name: 'السابق' }));
    expect(callbacks.onPrevious).not.toHaveBeenCalled();
  });

  it('shows a single number today', async () => {
    await renderContent(readerData({}, '5709'));
    expect(screen.getByText('حديث رقم ٥٧٠٩')).toBeOnTheScreen();
    expect(screen.queryByText(/–/)).toBeNull();
  });

  it('hides the header when showHeader is false', async () => {
    await renderContent(readerData(), { showHeader: false });
    expect(screen.queryByTestId('hadith-reader-header')).toBeNull();
  });

  it('shows the header with its back button when showHeader is true', async () => {
    const callbacks = await renderContent(readerData());
    await press(screen.getByRole('button', { name: 'رجوع' }));
    expect(callbacks.onBack).toHaveBeenCalledTimes(1);
  });

  it('draws no grade section', async () => {
    await renderContent(readerData());
    expect(screen.queryByText(/grade/i)).toBeNull();
  });

  it('passes the stored text through byte for byte', async () => {
    await renderContent(readerData({ hadith: { ...readerData().hadith, textAr: TEXT } }));
    expect(screen.getByTestId('hadith-reader-content-card-text')).toHaveTextContent(TEXT);
  });

  it('never centres the text', async () => {
    await renderContent(readerData());
    expect(flatStyle(screen.getByTestId('hadith-reader-content-card-text').props.style).textAlign).not.toBe('center');
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithReaderContent.tsx')).toEqual([]);
  });


  it('opens the text size control from the Aa button and closes it again', async () => {
    await renderContent(readerData());
    expect(screen.queryByTestId('hadith-reader-content-text-size')).toBeNull();
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    expect(screen.getByTestId('hadith-reader-content-text-size')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'حجم النص', expanded: true })).toBeOnTheScreen();
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    expect(screen.queryByTestId('hadith-reader-content-text-size')).toBeNull();
  });

  it('sends the text size change to the caller', async () => {
    const callbacks = await renderContent(readerData());
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    await press(screen.getByRole('button', { name: 'تكبير الخط' }));
    expect(callbacks.onFontScale).toHaveBeenCalled();
  });

  it('hides copy and share for a placeholder, keeps save, and keeps previous and next', async () => {
    await renderContent(readerData({ hadith: { ...readerData().hadith, hadithNumber: '1234', textAr: '', sourceCode: 'unavailable' } }));
    expect(screen.getByTestId('hadith-reader-content-card-unavailable')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'نسخ' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'مشاركة' })).toBeNull();
    expect(screen.getByTestId('hadith-reader-header-toolbar-save')).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-reader-content-pager-next')).toBeOnTheScreen();
  });
});

describe('HadithReaderContent explanations', () => {
  const EXPLANATION_A = {
    sourceName: '[اسم مصدر الشرح الأول]',
    explanation: PLACEHOLDER_TEXT,
    benefits: ['[فائدة تجريبية]'],
    wordMeanings: [{ word: '[كلمة تجريبية]', meaning: '[معنى تجريبي]' }],
    intro: null,
  };
  const EXPLANATION_B = { sourceName: '[اسم مصدر الشرح الثاني]', explanation: PLACEHOLDER_TEXT_LONG, benefits: null, wordMeanings: null, intro: null };

  function renderWithExplanations(
    explanations: HadithExplanationView[],
    options: { locale?: 'ar' | 'en'; sourceCode?: string | null } = {},
  ) {
    const data = readerData({ hadith: { ...readerData().hadith, sourceCode: options.sourceCode ?? null } });
    return renderUi(
      <HadithReaderContent
        data={data}
        explanations={explanations}
        onBack={jest.fn()}
        onCopy={jest.fn()}
        onFontScale={jest.fn()}
        onNext={jest.fn()}
        onPrevious={jest.fn()}
        onShare={jest.fn()}
        onToggleSave={jest.fn()}
        saved={false}
        showHeader={false}
        totalHadith={5432}
      />,
      { locale: options.locale ?? 'ar' },
    );
  }

  it('shows one explanation card under the hadith card', async () => {
    await renderWithExplanations([EXPLANATION_A]);
    expect(screen.getByTestId('hadith-reader-content-explanation-0')).toBeOnTheScreen();
    expect(screen.getByTestId('hadith-reader-content-explanation-0-source')).toHaveTextContent('[اسم مصدر الشرح الأول]');
    expect(screen.queryByTestId('hadith-reader-content-explanation-1')).toBeNull();
  });

  it('stacks two sources, one card each, in the given order', async () => {
    await renderWithExplanations([EXPLANATION_A, EXPLANATION_B]);
    expect(screen.getByTestId('hadith-reader-content-explanation-0')).toHaveTextContent(/\[اسم مصدر الشرح الأول\]/);
    expect(screen.getByTestId('hadith-reader-content-explanation-1')).toHaveTextContent(/\[اسم مصدر الشرح الثاني\]/);
  });

  it('shows no explanation section when there are none', async () => {
    await renderWithExplanations([]);
    expect(screen.queryByTestId('hadith-reader-content-explanation-0')).toBeNull();
    expect(screen.queryByText('الشرح')).toBeNull();
  });

  it('hides explanations for an unavailable hadith', async () => {
    await renderWithExplanations([EXPLANATION_A], { sourceCode: 'unavailable' });
    expect(screen.queryByTestId('hadith-reader-content-explanation-0')).toBeNull();
  });

  it('titles the card in English under the English UI', async () => {
    await renderWithExplanations([EXPLANATION_A], { locale: 'en' });
    expect(screen.getByTestId('hadith-reader-content-explanation-0-title')).toHaveTextContent('Explanation');
  });
});
