// One passage of a fast answer (frame FiqhFastAnswer, ADR 0114): its «[n] madhhab · book» header, the quote with its
// evidence underlined, and the citation chip that opens the passage. The number is the answer's own; nothing is renumbered.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText } from '@/shared/ui';

import type { FiqhBranch, FiqhQuote } from '../api/fiqh-api';
import { useFiqhLinkLabel } from '../hooks/useFiqhLinkLabel';
import { useOpenFiqhLink } from '../hooks/useOpenFiqhLink';
import { focusRangeInText } from '../utils/quoteFocus';
import { textLinks } from '../utils/quoteLinks';

import { FiqhCitationChip } from './FiqhCitationChip';
import { FiqhLinkChips } from './FiqhLinkChips';
import { FiqhRevealText } from './FiqhRevealText';

export function FiqhFastQuote({
  branch,
  quote,
  onOpen,
  testID,
}: {
  branch: FiqhBranch;
  quote: FiqhQuote;
  onOpen: (quote: FiqhQuote) => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const openLink = useOpenFiqhLink();
  const labelFor = useFiqhLinkLabel();
  // Links are converted to UTF-16 inside the shown «…» text, and labelled; none for an old answer (ADR 0113).
  const links = textLinks(quote.quote, quote.links, 1, labelFor);
  const focus = focusRangeInText(quote.quote, quote.focus, 1);

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <UiText
        accessibilityRole="header"
        style={[arabicTextDirection, { lineHeight: 20 }]}
        tone="brand"
        variant="caption"
        weight={600}
      >
        {t('fiqh.fast.header', { number: formatNumber(quote.number, locale), branch: t(`fiqh.branch.${branch}`), book: quote.book })}
      </UiText>
      <View accessibilityHint={focus !== null ? t('fiqh.fast.focus') : undefined} testID={`${testID}-focus`}>
        <FiqhRevealText animate={false} focus={focus} links={links} onOpenLink={openLink} testID={`${testID}-quote`} text={`«${quote.quote}»`} />
      </View>
      <FiqhCitationChip label={quote.citation} onPress={() => onOpen(quote)} testID={`${testID}-chip`} />
      <FiqhLinkChips links={links} onOpen={openLink} testID={`${testID}-links`} />
    </View>
  );
}
