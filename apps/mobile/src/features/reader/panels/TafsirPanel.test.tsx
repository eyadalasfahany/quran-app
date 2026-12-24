import { quranGlyphs } from '@/shared/ui/quran-glyphs';
import { quranTypeScale } from '@quran/design-tokens';
import { fireEvent } from '@testing-library/react-native';

import { quranFontFamily, themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { TafsirPanel, type TafsirOption } from './TafsirPanel';
import type { TafsirDownloadItem } from './TafsirDownloadList';

const AYAH_1_2 = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ';
const HTML = '<p>الحمد لله: الثناء على الله بصفاته <b>التي كلها أوصاف كمال</b>.</p><p>وبنعمه الظاهرة والباطنة.</p>';

const tafsirs: TafsirOption[] = [
  {
    authorName: 'نخبة من العلماء',
    authorAr: null,
    name: 'Al-Muyassar',
    nameAr: 'التفسير الميسر',
    resourceId: 16,
    direction: 'rtl',
  },
  { authorAr: 'ابن كثير', authorName: 'Hafiz Ibn Kathir', name: 'Ibn Kathir', nameAr: 'ابن كثير', resourceId: 14 },
];

type TextNode = string | { children: readonly TextNode[] };

function textContent(node: TextNode): string {
  if (typeof node === 'string') {
    return node;
  }
  return node.children.map(textContent).join('');
}

function htmlTextContent(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

const downloadItems: TafsirDownloadItem[] = [
  { resourceId: 16, title: 'التفسير الميسر', subtitle: 'نخبة من العلماء · ١٫٢ م.ب', state: 'available', progress: 0 },
  { resourceId: 14, title: 'ابن كثير', subtitle: 'جارٍ التنزيل · ابن كثير · ٤٫٨ م.ب', state: 'downloading', progress: 0.4 },
];

function renderPanel(overrides: Partial<Parameters<typeof TafsirPanel>[0]> = {}, locale: 'ar' | 'en' = 'ar') {
  const props: Parameters<typeof TafsirPanel>[0] = {
    coverage: null,
    downloadItems: [],
    html: HTML,
    mode: 'reading',
    onCancelDownload: jest.fn(),
    onDownloadTafsir: jest.fn(),
    onNext: jest.fn(),
    onOpenTafsir: jest.fn(),
    onPrevious: jest.fn(),
    onRetry: jest.fn(),
    onSelect: jest.fn(),
    selectedDownload: null,
    selectedId: 16,
    tafsirs,
    textUthmani: AYAH_1_2,
    verseNumber: 2,
    ...overrides,
  };
  return { props, view: renderUi(<TafsirPanel {...props} />, { locale }) };
}

describe('TafsirPanel', () => {
  it('renders the picker as a radio group with the selected tafsir checked', async () => {
    const { view } = renderPanel();
    const screen = await view;

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'التفسير الميسر' }).props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByRole('radio', { name: 'ابن كثير' }).props.accessibilityState).toEqual({ checked: false });
  });

  it('calls onSelect with the resource id', async () => {
    const { props, view } = renderPanel();
    const screen = await view;

    await fireEvent.press(screen.getByTestId('tafsir-panel-option-14'));

    expect(props.onSelect).toHaveBeenCalledWith(14);
  });

  it('renders the tafsir HTML without altering its text', async () => {
    const { view } = renderPanel();
    const screen = await view;

    expect(textContent(screen.getByTestId('tafsir-panel-body'))).toBe(htmlTextContent(HTML));
  });

  it('colours quoted ayahs in gold without altering their text', async () => {
    const html = '<p>قوله {إِيَّاكَ نَعْبُدُ} مناسب له، وكقوله ﴿بِسْمِ ٱللَّهِ ١﴾ هنا.</p>';
    const screen = await renderPanel({ html }).view;

    for (const quote of ['{إِيَّاكَ نَعْبُدُ}', '﴿بِسْمِ ٱللَّهِ ١﴾']) {
      expect(flatStyle(screen.getByText(quote).props.style).color).toBe(themes.light.colors.gold);
    }
    expect(textContent(screen.getByTestId('tafsir-panel-body'))).toBe(htmlTextContent(html));
  });

  it('gives the passage airier lines than the body style', async () => {
    const screen = await renderPanel().view;

    expect(flatStyle(screen.getByText('الثناء على الله بصفاته', { exact: false }).props.style)).toMatchObject({
      fontSize: 17,
      lineHeight: 30,
    });
  });

  it('reads right to left when the catalogue entry carries no direction', async () => {
    const screen = await renderPanel({ selectedId: 14 }).view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-body').props.style)).toMatchObject({ direction: 'rtl' });
    expect(flatStyle(screen.getByText('الثناء على الله بصفاته', { exact: false }).props.style)).toMatchObject({
      textAlign: 'auto',
      writingDirection: 'rtl',
    });
  });

  it('lets the passage win when the catalogue direction is wrong', async () => {
    const screen = await renderPanel({
      selectedId: 14,
      tafsirs: [{ authorAr: 'ابن كثير', authorName: 'Hafiz Ibn Kathir', direction: 'ltr', name: 'Ibn Kathir', nameAr: 'ابن كثير', resourceId: 14 }],
    }).view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-body').props.style)).toMatchObject({ direction: 'rtl' });
  });

  it('reads left to right for a Latin passage', async () => {
    const screen = await renderPanel({
      html: '<p>All praise is due to Allah, Lord of the worlds.</p>',
    }).view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-body').props.style)).toMatchObject({ direction: 'ltr' });
    expect(flatStyle(screen.getByText('All praise is due to Allah', { exact: false }).props.style)).toMatchObject({
      textAlign: 'auto',
      writingDirection: 'ltr',
    });
  });
  it('shows a loading region of seven placeholder lines in place of the passage while the tafsir downloads', async () => {
    const { view } = renderPanel({ loading: true });
    const screen = await view;

    const loading = screen.getByTestId('tafsir-panel-loading');
    expect(loading.props.accessibilityLabel).toBe('جارٍ التحميل');
    expect(loading.props.accessibilityState).toEqual({ busy: true });
    expect(screen.getByTestId('tafsir-panel-skeleton', { includeHiddenElements: true }).children).toHaveLength(7);
    expect(screen.queryByText('الثناء على الله بصفاته', { exact: false })).toBeNull();
  });

  it('shows the loading region, not the missing message, while a tafsir with no passage here downloads', async () => {
    const { view } = renderPanel({ html: null, loading: true });
    const screen = await view;

    expect(screen.getByTestId('tafsir-panel-loading')).toBeOnTheScreen();
    expect(screen.queryByTestId('tafsir-panel-no-entry')).toBeNull();
  });

  it('keeps the passage when not loading', async () => {
    const { view } = renderPanel({ loading: false });
    const screen = await view;

    expect(screen.queryByTestId('tafsir-panel-loading')).toBeNull();
    expect(screen.getByTestId('tafsir-panel-body')).toBeOnTheScreen();
  });

  it('keeps the Uthmani ayah exactly as stored with its marker', async () => {
    const { view } = renderPanel();
    const screen = await view;

    // The drawn text is the glyph map of the stored ayah; the label keeps the stored text (ADR 0142).
    expect(screen.getByTestId('tafsir-panel-ayah-text').props.children).toBe(quranGlyphs(AYAH_1_2));
    // The label is the stored ayah with its marker, on the QuranText that holds the marked text.
    expect(screen.getByTestId('tafsir-panel-ayah-block').props.accessibilityLabel).toBe(`${AYAH_1_2} ﴿٢﴾`);
    expect(textContent(screen.getByTestId('tafsir-panel-ayah-block'))).toBe(`${quranGlyphs(AYAH_1_2)} ﴿٢﴾`);
  });

  it('draws the ayah in a page-toned card with the frame radius, in the Quran font at the reader scale', async () => {
    const screen = await renderPanel({ fontScale: 1.2 }).view;
    const block = screen.getByTestId('tafsir-panel-ayah-block');

    expect(flatStyle(screen.getByTestId('tafsir-panel-ayah').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.surfacePage,
      borderColor: themes.light.colors.line,
      borderRadius: themes.light.radius.card,
      paddingVertical: themes.light.space[3],
    });
    expect(block.props.allowFontScaling).toBe(false);
    expect(flatStyle(block.props.style)).toMatchObject({
      fontFamily: quranFontFamily,
      fontSize: quranTypeScale.quranPanel.size * 1.2,
    });
  });

  it.each(locales)('sets the ayah block right to left and right-aligned in %s', async (locale) => {
    const { view } = renderPanel({}, locale);
    const screen = await view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-ayah-block').props.style)).toMatchObject({
      textAlign: 'right',
      writingDirection: 'rtl',
    });
  });

  it.each(locales)('shows the source caption in %s', async (locale) => {
    const { view } = renderPanel({}, locale);
    const screen = await view;

    expect(screen.getByTestId('tafsir-panel-source')).toHaveTextContent(
      locale === 'ar' ? 'المصدر: نخبة من العلماء · عبر Quran Foundation' : 'Source: نخبة من العلماء · via Quran Foundation',
    );
  });

  it('credits the Arabic author in Arabic and the English author in English', async () => {
    const arabic = await renderPanel({ selectedId: 14 }, 'ar').view;
    expect(arabic.getByTestId('tafsir-panel-source')).toHaveTextContent('المصدر: ابن كثير · عبر Quran Foundation');

    const english = await renderPanel({ selectedId: 14 }, 'en').view;
    expect(english.getByTestId('tafsir-panel-source')).toHaveTextContent('Source: Hafiz Ibn Kathir · via Quran Foundation');
  });

  it.each([
    ['ar', 'المصدر: برهان الدين البقاعي · عبر QUL'],
    ['en', "Source: Burhan al-Din al-Biqa'i · via QUL"],
  ] as const)('names QUL for its tafsirs in %s (ADR 0144)', async (locale, credit) => {
    const biqai = { authorAr: 'برهان الدين البقاعي', authorName: "Burhan al-Din al-Biqa'i", name: 'Nazm al-Durar', nameAr: 'نظم الدرر للبقاعي', resourceId: 70, sourceKey: 'qul-498' };
    const screen = await renderPanel({ selectedId: 70, tafsirs: [biqai] }, locale).view;
    expect(screen.getByTestId('tafsir-panel-source')).toHaveTextContent(credit);
  });

  it('credits the other author when the interface language has none', async () => {
    const arabic = await renderPanel(
      { tafsirs: [{ authorAr: null, authorName: 'Hafiz Ibn Kathir', name: 'Ibn Kathir', nameAr: 'ابن كثير', resourceId: 14 }], selectedId: 14 },
      'ar',
    ).view;
    expect(arabic.getByTestId('tafsir-panel-source')).toHaveTextContent('المصدر: Hafiz Ibn Kathir · عبر Quran Foundation');
  });

  it.each([
    ['ar', 'يغطي هذا المقطع الآية ٢'],
    ['en', 'This passage covers ayah 2'],
  ] as const)('names the single ayah the passage covers in %s', async (locale, caption) => {
    const screen = await renderPanel({}, locale).view;
    expect(screen.getByTestId('tafsir-panel-coverage')).toHaveTextContent(caption);
  });

  it('hides the coverage caption when the tafsir has no passage for this ayah', async () => {
    const screen = await renderPanel({ html: null }, 'en').view;
    expect(screen.queryByTestId('tafsir-panel-coverage')).toBeNull();
  });

  it('scrolls the tafsir picker in a sheet', async () => {
    const screen = await renderPanel({ layout: 'sheet' }, 'en').view;

    expect(screen.getByLabelText('Choose a tafsir').props.horizontal).toBe(true);
  });

  it('wraps the tafsir picker in the side panel', async () => {
    const screen = await renderPanel({ layout: 'panel' }, 'en').view;

    expect(screen.getByLabelText('Choose a tafsir').props.horizontal).toBeUndefined();
  });

  it('floats the previous and next bar over a sheet', async () => {
    const screen = await renderPanel({ layout: 'sheet' }, 'en').view;

    expect(screen.getByTestId('tafsir-panel-steps-pill')).toBeOnTheScreen();
  });

  it('sets the previous and next buttons at the foot of the side panel', async () => {
    const screen = await renderPanel({ layout: 'panel' }, 'en').view;

    expect(screen.queryByTestId('tafsir-panel-steps-pill')).toBeNull();
    expect(screen.getByTestId('tafsir-panel-steps')).toBeOnTheScreen();
  });

  it.each([
    ['sheet', 12],
    ['panel', 13],
  ] as const)('sets the source credit at %s pt in the %s layout', async (layout, size) => {
    const screen = await renderPanel({ layout }, 'en').view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-source').props.style).fontSize).toBe(size);
  });

  it('leaves the frame gap between the passage and its credit', async () => {
    const screen = await renderPanel({}, 'en').view;
    const column = screen.getByTestId('tafsir-panel-body').parent;

    expect(flatStyle(column?.props.style).gap).toBe(themes.light.size.bodyCreditGap);
  });

  it.each([
    ['ar', 'التفسير الميسر', 'ابن كثير'],
    ['en', 'Al-Muyassar', 'Ibn Kathir'],
  ] as const)('shows the %s name on the chips and in the name row', async (locale, selectedName, otherName) => {
    const screen = await renderPanel({}, locale).view;

    expect(screen.getByRole('radio', { name: selectedName })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: otherName })).toBeOnTheScreen();
    expect(screen.getByTestId('tafsir-panel-name')).toHaveTextContent(selectedName);
  });

  it('falls back to the other name, then to the numbered placeholder, when a name is missing', async () => {
    const onlyEnglish = await renderPanel(
      { tafsirs: [{ authorName: null, authorAr: null, name: 'Al-Muyassar', nameAr: null, resourceId: 16 }] },
      'ar',
    ).view;
    expect(onlyEnglish.getByTestId('tafsir-panel-name')).toHaveTextContent('Al-Muyassar');

    const unnamed = await renderPanel({ tafsirs: [{ authorName: null, authorAr: null, name: null, nameAr: null, resourceId: 16 }] }, 'ar').view;
    expect(unnamed.getByTestId('tafsir-panel-name')).toHaveTextContent('تفسير 16');
    expect(unnamed.getByTestId('tafsir-panel-source')).toHaveTextContent('المصدر: تفسير 16 · عبر Quran Foundation');
  });

  it('credits the display name when the tafsir has no author', async () => {
    const screen = await renderPanel(
      { tafsirs: [{ authorName: null, authorAr: null, name: 'Al-Muyassar', nameAr: 'التفسير الميسر', resourceId: 16 }] },
      'en',
    ).view;

    expect(screen.getByTestId('tafsir-panel-source')).toHaveTextContent('Source: Al-Muyassar · via Quran Foundation');
  });

  it('sets the passage direction from the tafsir when the passage has no strong characters', async () => {
    const screen = await renderPanel(
      {
        html: '<p>123 · —</p>',
        tafsirs: [{ authorName: null, authorAr: null, direction: 'ltr', name: 'Ibn Kathir', nameAr: null, resourceId: 14 }],
        selectedId: 14,
      },
      'en',
    ).view;

    expect(flatStyle(screen.getByTestId('tafsir-panel-body').props.style)).toMatchObject({ direction: 'ltr' });
  });

  describe('list mode', () => {
    it.each(locales)('shows the download list alone in %s', async (locale) => {
      const screen = await renderPanel({ downloadItems, mode: 'list' }, locale).view;

      expect(screen.getByTestId('tafsir-panel-downloads-row-16')).toBeOnTheScreen();
      expect(screen.getByTestId('tafsir-panel-downloads-row-14')).toBeOnTheScreen();
      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.queryByTestId('tafsir-panel-ayah')).toBeNull();
      expect(screen.queryByTestId('tafsir-panel-steps')).toBeNull();
      expect(screen.queryByTestId('tafsir-panel-steps-pill')).toBeNull();
    });

    it('calls onDownloadTafsir with the row id when its download button is pressed', async () => {
      const { props, view } = renderPanel({ downloadItems, mode: 'list' }, 'en');
      const screen = await view;

      await fireEvent.press(screen.getByTestId('tafsir-panel-downloads-row-16-action'));

      expect(props.onDownloadTafsir).toHaveBeenCalledWith(16);
    });

    it('calls onOpenTafsir when an installed row is opened', async () => {
      const { props, view } = renderPanel(
        { downloadItems: [{ ...downloadItems[0]!, state: 'installed' }], mode: 'list' },
        'en',
      );
      const screen = await view;

      await fireEvent.press(screen.getByRole('button', { name: /^Open / }));

      expect(props.onOpenTafsir).toHaveBeenCalledWith(16);
    });
  });

  describe('offline mode', () => {
    it.each([
      ['ar', 'إعادة المحاولة'],
      ['en', 'Try again'],
    ] as const)('shows the empty state with a retry in %s', async (locale, label) => {
      const screen = await renderPanel({ mode: 'offline', tafsirs: [] }, locale).view;

      expect(screen.getByTestId('tafsir-panel-empty')).toBeOnTheScreen();
      expect(screen.queryByTestId('tafsir-panel-downloads')).toBeNull();
      expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
    });

    it('calls onRetry when the retry is pressed', async () => {
      const { props, view } = renderPanel({ mode: 'offline', tafsirs: [] }, 'en');
      const screen = await view;

      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

      expect(props.onRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('selected download', () => {
    it('replaces the passage with the row of a tafsir that is not readable, keeping chips and stepper', async () => {
      const screen = await renderPanel({ selectedDownload: downloadItems[1]!, selectedId: 14 }, 'en').view;

      expect(screen.getByTestId('tafsir-panel-download-row-14')).toBeOnTheScreen();
      expect(screen.queryByTestId('tafsir-panel-body')).toBeNull();
      expect(screen.queryByTestId('tafsir-panel-name')).toBeNull();
      expect(screen.queryByTestId('tafsir-panel-source')).toBeNull();
      expect(screen.getAllByRole('radio')).toHaveLength(2);
      expect(screen.getByTestId('tafsir-panel-ayah')).toBeOnTheScreen();
      expect(screen.getByTestId('tafsir-panel-steps')).toBeOnTheScreen();
    });

    it('draws the row without the intro line', async () => {
      const screen = await renderPanel({ selectedDownload: downloadItems[0]!, selectedId: 16 }, 'en').view;

      expect(screen.queryByText('Download a tafsir to read it offline')).toBeNull();
    });

    it('starts a failed download with the failure in its subtitle', async () => {
      const failed: TafsirDownloadItem = { ...downloadItems[0]!, state: 'available', subtitle: 'Download failed · Al-Muyassar' };
      const screen = await renderPanel({ selectedDownload: failed, selectedId: 16 }, 'en').view;

      expect(screen.getByText('Download failed · Al-Muyassar')).toBeOnTheScreen();
    });
  });

  describe('English tafsirs', () => {
    const englishTafsir: TafsirOption = {
      authorAr: 'نسخة مترجمة',
      authorName: 'Wahiduddin Khan',
      direction: 'ltr',
      languageCode: 'en',
      name: 'Tazkirul Quran',
      nameAr: 'تذكير القرآن',
      resourceId: 5,
    };
    const arabicMuyassar: TafsirOption = {
      authorAr: null,
      authorName: 'نخبة من العلماء',
      direction: 'rtl',
      name: 'Al-Muyassar',
      nameAr: 'التفسير الميسر',
      resourceId: 16,
    };
    const arabicKathir: TafsirOption = {
      authorAr: 'ابن كثير',
      authorName: 'Hafiz Ibn Kathir',
      name: 'Ibn Kathir',
      nameAr: 'ابن كثير',
      resourceId: 14,
    };
    const mixed = [arabicMuyassar, arabicKathir, englishTafsir];
    const label = (locale: 'ar' | 'en') => (locale === 'ar' ? 'التفسير بالإنجليزية' : 'English tafsir');

    it('lists the Arabic tafsirs first, then the English group', async () => {
      const screen = await renderPanel({ tafsirs: mixed }).view;

      expect(screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)).toEqual([
        'التفسير الميسر',
        'ابن كثير',
        'Tazkirul Quran',
      ]);
    });

    it.each(locales)('shows the group label before the first English chip in %s', async (locale) => {
      const screen = await renderPanel({ tafsirs: mixed }, locale).view;

      expect(screen.getByRole('header', { name: label(locale) })).toBeOnTheScreen();
      expect(screen.getByTestId('tafsir-panel-english-group')).toBeOnTheScreen();
    });

    it('shows no group label when no English tafsir is in the list', async () => {
      const screen = await renderPanel().view;

      expect(screen.queryByRole('header', { name: label('ar') })).toBeNull();
      expect(screen.queryByTestId('tafsir-panel-english-group')).toBeNull();
    });

    it('wraps the group label onto its own line in the side panel', async () => {
      const screen = await renderPanel({ layout: 'panel', tafsirs: mixed }).view;

      expect(flatStyle(screen.getByTestId('tafsir-panel-english-group').props.style).flexBasis).toBe('100%');
    });

    it('shows the English name of an English tafsir in both interfaces', async () => {
      const arabic = await renderPanel({ selectedId: 5, tafsirs: mixed }, 'ar').view;
      expect(arabic.getByRole('radio', { name: 'Tazkirul Quran' })).toBeOnTheScreen();
      expect(arabic.getByTestId('tafsir-panel-name')).toHaveTextContent('Tazkirul Quran');

      const english = await renderPanel({ selectedId: 5, tafsirs: mixed }, 'en').view;
      expect(english.getByRole('radio', { name: 'Tazkirul Quran' })).toBeOnTheScreen();
    });

    it('shows an English passage left to right when an English tafsir is selected', async () => {
      const screen = await renderPanel({
        html: '<p>FIXTURE tafsir text 1 — not a tafsir</p>',
        selectedId: 5,
        tafsirs: mixed,
      }).view;

      expect(flatStyle(screen.getByTestId('tafsir-panel-body').props.style)).toMatchObject({ direction: 'ltr' });
      expect(flatStyle(screen.getByText('FIXTURE tafsir text 1 — not a tafsir', { exact: false }).props.style)).toMatchObject({
        textAlign: 'auto',
        writingDirection: 'ltr',
      });
    });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/TafsirPanel.tsx')).toEqual([]);
  });
});
