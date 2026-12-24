import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useViewReport } from '@/features/rewards/recording/useViewReport';
import { reportDuaView } from '@/features/rewards/recording/view-reports';
import { AzkarTextSizeControl } from '@/features/azkar/components/AzkarTextSizeControl';
import { useAzkarFontScale } from '@/features/azkar/data/hooks';
import { quranSegmentKey } from '@/features/azkar/data/quran-segments';
import { hadithHref } from '@/features/hadith/routes';

import { DuaExcerptAttribution } from '../components/DuaExcerptAttribution';
import { DuaFullHadithRow } from '../components/DuaFullHadithRow';
import { DuaInstructionLine } from '../components/DuaInstructionLine';
import { DuaReaderActions } from '../components/DuaReaderActions';
import { DuaReaderPage } from '../components/DuaReaderPage';
import { DuaShowArabicRow } from '../components/DuaShowArabicRow';
import { DuaSourceBlock } from '../components/DuaSourceBlock';
import { DuaSourcedBody } from '../components/DuaSourcedBody';
import { DuaSourcedEnglish } from '../components/DuaSourcedEnglish';
import { type DuaPager } from '../data/category-pager';
import { useDuaGroupTitle, useShowArabic, useSourcedDua, useSourcedHadithRef, useSourcedQuranVerses } from '../data/hooks';
import type { SourcedDuaDetail } from '../data/model';
import { toAzkarSegments } from '../data/sourced-repository';
import { duaHisnShareText, duaSourcedShareText } from '../data/share-text';
import { duasHref, goBackOr } from '../routes';

/** The pager of a sourced dua opened outside a category (search, favourites): one item, «١ من ١» (ADR 0105). */
const ONE_ITEM_PAGER: DuaPager = { position: 1, total: 1, previousHref: null, nextHref: null };

/** The Arabic display text of a sourced dua: its segments in order (Quran quotes from `content.db`), or the stored text. */
function arabicBody(dua: SourcedDuaDetail, quranVerses: ReadonlyMap<string, readonly string[]>): string {
  if (dua.segments.length === 0) {
    return dua.textAr;
  }
  const segments = toAzkarSegments(dua.itemId, dua.resourceId, dua.segments);
  return duaHisnShareText([{ segments }], (segment) => quranVerses.get(quranSegmentKey(segment)) ?? []);
}

/**
 * One Duas v2 sourced dua (screens/, #DuaSourcedDetail, #DuaExcerptDetail; ADR 0105). The dua block, then the source
 * block: the reference, or for a HadeethEnc excerpt its attribution and the link to the whole hadith; a link to the
 * hadith reader appears only when the pack ships a reference. English UI with an English meaning shows that meaning, with
 * a remembered «Show Arabic» switch that adds the Arabic block above it. No audio (ADR 0055). Paged within its category.
 */
export function DuaSourcedDetailScreen({
  duaKey,
  pager,
  title,
  testID = 'screen-dua-sourced-detail',
}: {
  duaKey: string;
  pager?: DuaPager;
  title?: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  useViewReport(duaKey, () => reportDuaView(duaKey));
  const locale = useLocale();
  const dua = useSourcedDua(duaKey);
  const quranVerses = useSourcedQuranVerses(dua);
  const hadithRef = useSourcedHadithRef(duaKey);
  const [fontScale, setFontScale] = useAzkarFontScale();
  const [textSizeOpen, setTextSizeOpen] = useState(false);
  const [showArabic, setShowArabic] = useShowArabic();

  const groupTitle = useDuaGroupTitle(dua?.groupId ?? null);
  const readingPager = pager ?? (dua === undefined ? null : ONE_ITEM_PAGER);
  // A dua opened outside its category (deep link, search, favourite) shows its own group's title, then the Duas title.
  const listTitle = title ?? groupTitle ?? t('duas.home.title');

  if (dua === undefined || readingPager === null) {
    return <DuaReaderPage fraction={0} onClose={() => goBackOr(duasHref.home)} progressText="" testID={testID} title={listTitle} />;
  }

  const progressText = t('duas.hadith.progress', {
    current: formatNumber(readingPager.position, locale),
    total: formatNumber(readingPager.total, locale),
  });
  const fraction = readingPager.total === 0 ? 0 : readingPager.position / readingPager.total;

  const excerpt = dua.origin === 'hadeethenc';
  // English UI with an English meaning: the meaning is the main text; «Show Arabic» adds the Arabic block above it.
  const englishMeaning = locale === 'en' && dua.textEn !== null ? dua.textEn : null;
  const englishOnly = englishMeaning !== null && !showArabic;
  const arabic = arabicBody(dua, quranVerses);

  const onShare = () => {
    const body = englishOnly ? englishMeaning : arabic;
    void Share.share({
      message: duaSourcedShareText({
        body,
        sourceLine: excerpt ? t('duas.sourced.excerptFrom') : dua.reference,
      }),
    });
  };

  const segments = toAzkarSegments(dua.itemId, dua.resourceId, dua.segments);

  return (
    <DuaReaderPage
      actions={
        <DuaReaderActions
          duaKey={dua.duaKey}
          onShare={onShare}
          onTextSize={() => setTextSizeOpen((open) => !open)}
          textSizeOpen={textSizeOpen}
        />
      }
      fraction={fraction}
      onClose={() => goBackOr(duasHref.home)}
      pager={readingPager}
      progressText={progressText}
      testID={testID}
      textSize={textSizeOpen ? <AzkarTextSizeControl onChange={setFontScale} value={fontScale} /> : null}
      title={listTitle}
    >
      {dua.instructionAr === null ? null : <DuaInstructionLine text={dua.instructionAr} />}
      {englishMeaning === null ? (
        <DuaSourcedBody fontScale={fontScale} quranVerses={quranVerses} segments={segments} textAr={dua.textAr} />
      ) : (
        <>
          {englishOnly ? null : <DuaSourcedBody fontScale={fontScale} quranVerses={quranVerses} segments={segments} textAr={dua.textAr} />}
          <DuaSourcedEnglish fontScale={fontScale} text={englishMeaning} />
        </>
      )}
      <DuaSourceBlock
        leading={englishMeaning === null ? null : <DuaShowArabicRow onValueChange={setShowArabic} value={showArabic} />}
        locale={locale}
        reference={excerpt ? null : dua.reference}
      >
        {excerpt ? <DuaExcerptAttribution /> : null}
        {excerpt && dua.hasFullHadith ? (
          <DuaFullHadithRow
            label={t('duas.sourced.fullHadithExplained')}
            onPress={() => router.push(duasHref.sourcedHadith(dua.duaKey))}
          />
        ) : null}
        {!excerpt && hadithRef !== undefined ? (
          <DuaFullHadithRow
            label={t('duas.sourced.fullHadith')}
            onPress={() => router.push(hadithHref.reader(hadithRef.slug, hadithRef.hadithNumber))}
          />
        ) : null}
      </DuaSourceBlock>
    </DuaReaderPage>
  );
}
