// The answer of a fast question (frame FiqhFastAnswer, ADR 0114): the count line, a flat numbered list of the passages
// that carry evidence, the summary, the fixed line that says these are the nearest passages, and the button to the
// detailed answer. The numbers are the answer's own; the summary's cite numbers open the passage with that number.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import type { FiqhAnswer, FiqhQuote, FiqhSummary } from '../api/fiqh-api';

import { FiqhChatSummary } from './FiqhChatSummary';
import { FiqhFastQuote } from './FiqhFastQuote';

export function FiqhFastAnswer({
  answer,
  summary,
  onCitationOpen,
  onShowDetailed,
  testID = 'fiqh-fast-answer',
}: {
  answer: FiqhAnswer;
  /** The summary to show, or null while it is pending or was dropped (the turn shows that line instead). */
  summary: FiqhSummary | null;
  onCitationOpen: (quote: FiqhQuote) => void;
  onShowDetailed: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  const passages = answer.sections.flatMap((section) =>
    section.status === 'answered' ? section.quotes.map((quote) => ({ branch: section.branch, quote })) : [],
  );
  const count = passages.length;

  function openCite(number: number) {
    const found = passages.find((passage) => passage.quote.number === number);
    if (found !== undefined) {
      onCitationOpen(found.quote);
    }
  }

  return (
    <View style={{ gap: theme.space[4] }} testID={testID}>
      <UiText style={{ lineHeight: 20 }} tone="muted" variant="caption" weight={600}>
        {t('fiqh.fast.lead', { count, number: formatNumber(count, locale) })}
      </UiText>

      <View style={{ gap: theme.space[4] }}>
        {passages.map(({ branch, quote }, index) => (
          <FiqhFastQuote
            branch={branch}
            key={`${quote.passage_id}-${quote.number}`}
            onOpen={onCitationOpen}
            quote={quote}
            testID={`${testID}-passage-${index}`}
          />
        ))}
      </View>

      {summary !== null ? <FiqhChatSummary onCite={openCite} summary={summary} testID={`${testID}-summary`} /> : null}

      <UiText style={{ lineHeight: 19 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.fast.fixed')}
      </UiText>

      <Button label={t('fiqh.fast.showDetailed')} onPress={onShowDetailed} testID={`${testID}-detailed`} variant="secondary" />
    </View>
  );
}
