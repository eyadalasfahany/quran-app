import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTheme } from '@/core/theme';
import { AzkarTextSizeControl } from '@/features/azkar/components/AzkarTextSizeControl';

import { bookTitle, collectionTitle } from '../titles';
import { hadithNumberText } from '../number-text';
import { isUnavailableHadith } from '../source-credit';
import type { HadithReaderData } from '../types';

import { HadithExplanationCard, type HadithExplanationView } from './HadithExplanationCard';
import { HadithPager } from './HadithPager';
import { HadithReaderCard } from './HadithReaderCard';
import { HadithReaderHeader } from './HadithReaderHeader';

/**
 * The reading column of one hadith: the header (optional) with «Aa», the text size control when it is open, the card
 * with the text and its source line, the explanations, and the pager (ADR 0149). The text size is the one Azkar and
 * Duas use. No grade is read or drawn.
 */
export function HadithReaderContent({
  data,
  totalHadith,
  saved,
  onToggleSave,
  onCopy,
  onShare,
  onPrevious,
  onNext,
  onBack,
  showHeader,
  fontScale = 1,
  onFontScale,
  explanations = [],
  testID = 'hadith-reader-content',
}: {
  data: HadithReaderData;
  totalHadith: number | null;
  saved: boolean;
  onToggleSave: () => void;
  onCopy: () => void;
  onShare: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onBack: () => void;
  showHeader: boolean;
  /** The reader's text size, a multiplier of the token sizes. */
  fontScale?: number;
  onFontScale: (value: number) => void;
  /** The explanations of this hadith, one card each under the hadith card. Hidden for an unavailable hadith. */
  explanations?: HadithExplanationView[];
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { hadith, previous, next } = data;
  const numberText = hadithNumberText(hadith);
  const unavailable = isUnavailableHadith(hadith.sourceCode);
  const [textSizeOpen, setTextSizeOpen] = useState(false);

  return (
    <View style={{ flex: 1, gap: theme.space[3] }} testID={testID}>
      {showHeader ? (
        <HadithReaderHeader
          bookTitle={bookTitle(hadith.book, locale, t)}
          collectionTitle={collectionTitle(hadith.collection, locale, t)}
          onBack={onBack}
          onShare={onShare}
          onTextSize={() => setTextSizeOpen((open) => !open)}
          onToggleSave={onToggleSave}
          saved={saved}
          shareable={!unavailable}
          textSizeOpen={textSizeOpen}
        />
      ) : null}
      {textSizeOpen ? <AzkarTextSizeControl onChange={onFontScale} value={fontScale} testID={`${testID}-text-size`} /> : null}
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ gap: theme.space[3], paddingBottom: theme.space[4] }}>
        <HadithReaderCard
          chainEnd={null}
          fontScale={fontScale}
          hadithNumber={numberText}
          onCopy={onCopy}
          text={hadith.textAr}
          unavailable={unavailable}
          testID={`${testID}-card`}
        />
        {unavailable
          ? null
          : explanations.map((explanation, index) => (
              <HadithExplanationCard key={index} {...explanation} testID={`${testID}-explanation-${index}`} />
            ))}
      </ScrollView>
      <HadithPager
        hasNext={next !== null}
        hasPrevious={previous !== null}
        onNext={onNext}
        onPrevious={onPrevious}
        position={numberText}
        testID={`${testID}-pager`}
        total={totalHadith}
      />
    </View>
  );
}
