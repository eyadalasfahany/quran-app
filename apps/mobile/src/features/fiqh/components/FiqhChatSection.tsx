// Frames FiqhChatAnswer (screens/frames/fiqh).
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText } from '@/shared/ui';

import { useFiqhLinkLabel } from '../hooks/useFiqhLinkLabel';
import { useOpenFiqhLink } from '../hooks/useOpenFiqhLink';
import { nearestAsQuote, type FiqhQuote, type FiqhSection } from '../api/fiqh-api';
import { focusRangeInText } from '../utils/quoteFocus';
import { textLinks } from '../utils/quoteLinks';

import { FiqhCitationChip } from './FiqhCitationChip';
import { FiqhLinkChips } from './FiqhLinkChips';
import { FiqhRevealText } from './FiqhRevealText';

/**
 * One branch of the chat answer: its heading, then its quotes as paragraphs, each followed by its citation chip,
 * or the nearest places, or the «لم نجد نصًا» line. The answer part of a quote is drawn in the normal ink (ADR 0110).
 * With `reveal`, the quotes come one after another: each quote's text reveals, then its chip appears, and `onRevealed`
 * fires when the branch is complete. Without `reveal` (a branch already shown, or Reduce Motion) everything is in place
 * at once.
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
  /** `nearest` is true for a nearest place's passage (not an answer): the sheet labels it so. */
  onOpen: (quote: FiqhQuote, nearest?: boolean) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const openLink = useOpenFiqhLink();
  const labelFor = useFiqhLinkLabel();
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
          // Links are converted to UTF-16 inside the shown «…» text, and labelled; none for an old answer (ADR 0113).
          const links = textLinks(quote.quote, quote.links, 1, labelFor);
          return (
            <View key={`${quote.passage_id}-${quote.number}`} style={{ gap: theme.space[2] }}>
              <FiqhRevealText
                animate={active}
                focus={focusRangeInText(quote.quote, quote.focus, 1)}
                links={links}
                onDone={active ? () => setStep((previous) => previous + 1) : undefined}
                onOpenLink={openLink}
                testID={`${id}-quote-${index}`}
                text={`«${quote.quote}»`}
              />
              {!reveal || index < step ? (
                <FiqhCitationChip label={quote.citation} onPress={() => onOpen(quote)} testID={`${id}-chip-${index}`} />
              ) : null}
              {!reveal || index < step ? (
                <FiqhLinkChips links={links} onOpen={openLink} testID={`${id}-links-${index}`} />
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
            ? section.nearest.map((place, index) => {
                // an older service sends no passages: the place stays plain text
                const passage = section.nearest_passages?.[index];
                return (
                  <FiqhCitationChip
                    key={`${index}-${place}`}
                    label={passage?.citation ?? place}
                    onPress={passage ? () => onOpen(nearestAsQuote(passage), true) : undefined}
                    testID={`${id}-nearest-${index}`}
                  />
                );
              })
            : null}
        </View>
      ) : null}
    </View>
  );
}
