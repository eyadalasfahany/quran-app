// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText } from '@/shared/ui';

import type { FiqhQuote, FiqhSection } from '../api/fiqh-api';

import { FiqhCitationChip } from './FiqhCitationChip';
import { FiqhDevNote } from './FiqhDevNote';
import { FiqhRevealText } from './FiqhRevealText';

/**
 * One branch of the chat answer (frame FiqhChatAnswer): its heading, then its quotes as paragraphs, each followed by its
 * citation chip, or the nearest places, or the «لم نجد نصًا» line. With `reveal`, the quotes come one after another: each
 * quote's text reveals, then its chip appears, and `onRevealed` fires when the branch is complete. Without `reveal` (a
 * branch already shown, or Reduce Motion) everything is in place at once. Dev lines stay in FiqhDevNote.
 */
export function FiqhChatSection({
  section,
  reveal,
  onRevealed,
  onOpen,
  testID,
}: {
  section: FiqhSection;
  reveal: boolean;
  onRevealed: () => void;
  onOpen: (quote: FiqhQuote) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const id = testID ?? `fiqh-section-${section.branch}`;
  const quotes = section.status === 'answered' ? section.quotes : [];
  // Quotes whose text has finished revealing (only used while `reveal` is on).
  const [step, setStep] = useState(0);
  // The lead line of a `nearest` or `none` branch has finished revealing.
  const [leadDone, setLeadDone] = useState(false);
  const complete = section.status === 'answered' ? step >= quotes.length : leadDone;
  const notified = useRef(false);

  useEffect(() => {
    if (reveal && complete && !notified.current) {
      notified.current = true;
      onRevealed();
    }
  }, [complete, onRevealed, reveal]);

  const devLines: string[] = [];
  if (section.error !== null) {
    devLines.push(t('fiqh.dev.sectionError', { error: section.error }));
  }
  if (section.counts.dropped > 0 || section.counts.rejected > 0) {
    devLines.push(
      t('fiqh.dev.counts', {
        dropped: formatNumber(section.counts.dropped, locale),
        rejected: formatNumber(section.counts.rejected, locale),
      }),
    );
  }

  // While revealing, only quotes up to the current one are mounted; the current one is the only one animating.
  const visibleQuotes = reveal ? quotes.slice(0, step + 1) : quotes;

  return (
    <View style={{ gap: theme.space[1] }} testID={id}>
      <UiText
        accessibilityRole="header"
        style={[arabicTextDirection, { fontSize: 18, lineHeight: 26 }]}
        tone="brand"
        variant="displaySm"
        weight={700}
      >
        {t(`fiqh.branch.${section.branch}`)}
      </UiText>
      <View style={{ gap: theme.space[3] }}>
        {visibleQuotes.map((quote, index) => {
          const active = reveal && index === step;
          return (
            <View key={`${quote.passage_id}-${quote.number}`} style={{ gap: theme.space[2] }}>
              <FiqhRevealText
                animate={active}
                onDone={active ? () => setStep((previous) => previous + 1) : undefined}
                testID={`${id}-quote-${index}`}
                text={`«${quote.quote}»`}
              />
              {!reveal || index < step ? (
                <FiqhCitationChip label={quote.citation} onPress={() => onOpen(quote)} testID={`${id}-chip-${index}`} />
              ) : null}
            </View>
          );
        })}
      </View>
      {section.status === 'nearest' || section.status === 'none' ? (
        <View style={{ gap: theme.space[2] }}>
          <FiqhRevealText
            animate={reveal}
            onDone={reveal ? () => setLeadDone(true) : undefined}
            testID={`${id}-lead`}
            text={section.status === 'nearest' ? t('fiqh.nearestLead') : t('fiqh.none')}
          />
          {section.status === 'nearest' && (!reveal || leadDone)
            ? section.nearest.map((place, index) => (
                <FiqhCitationChip key={`${index}-${place}`} label={place} testID={`${id}-nearest-${index}`} />
              ))
            : null}
        </View>
      ) : null}
      <FiqhDevNote lines={devLines} testID={`${id}-dev`} />
    </View>
  );
}
