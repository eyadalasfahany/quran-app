// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { useDissolve } from '@/core/theme/motion';
import { arabicTextDirection, UiText } from '@/shared/ui';

import type { FiqhSummary } from '../api/fiqh-api';

// The cite number is small, so its touch target is widened to 44 pt around it.
const CITE_HIT_SLOP = { bottom: 15, left: 10, right: 10, top: 15 };

/**
 * The automatic summary as flowing text (frame FiqhChatAnswer): the gold label, then each sentence followed by its small
 * brand cite numbers. A cite number is a button that opens its passage. The summary arrives whole and fades in
 * (`standard`), unless Reduce Motion is on. It is only rendered once the server kept it.
 */
export function FiqhChatSummary({
  summary,
  onCite,
  testID = 'fiqh-summary',
}: {
  summary: FiqhSummary;
  onCite: (number: number) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const dissolve = useDissolve();
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <Animated.View entering={reduceMotion ? undefined : dissolve.entering} style={{ gap: theme.space[2] }} testID={testID}>
      <UiText tone="goldInk" variant="caption" weight={600}>
        {t('fiqh.summaryLabel')}
      </UiText>
      {summary.sentences.map((sentence, index) => (
        <UiText key={`${index}`} style={[arabicTextDirection, { fontSize: 16, lineHeight: 26 }]} variant="body">
          {sentence.text}
          {sentence.cites.map((cite) => (
            <Pressable
              accessibilityLabel={t('fiqh.cite', { number: formatNumber(cite, locale) })}
              accessibilityRole="button"
              hitSlop={CITE_HIT_SLOP}
              key={`${index}-${cite}`}
              onPress={() => onCite(cite)}
              testID={`${testID}-cite-${cite}`}
            >
              <UiText style={{ fontSize: 11, lineHeight: 14 }} tone="brand" variant="label" weight={600}>
                {` [${formatNumber(cite, locale)}]`}
              </UiText>
            </Pressable>
          ))}
        </UiText>
      ))}
    </Animated.View>
  );
}
