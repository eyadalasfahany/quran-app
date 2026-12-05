// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhSection } from '../api/fiqh-api';

import { FiqhDevNote } from './FiqhDevNote';
import { FiqhQuoteItem } from './FiqhQuoteItem';

/**
 * One branch of the answer: its title, then its quotes, or the nearest places, or the honest «لم نجد نصًا» line.
 * Dev notes (an error, the dropped and rejected counts) follow, and they are only ever shown in the dev preview.
 */
export function FiqhSectionCard({ section, testID }: { section: FiqhSection; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const id = testID ?? `fiqh-section-${section.branch}`;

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

  return (
    <View
      accessibilityLabel={t(`fiqh.branch.${section.branch}`)}
      accessibilityRole="summary"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.xl,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        padding: theme.space[4],
      }}
      testID={id}
    >
      <UiText style={arabicTextDirection} tone="brand" variant="headline" weight={600}>
        {t(`fiqh.branch.${section.branch}`)}
      </UiText>
      {section.status === 'answered'
        ? section.quotes.map((quote) => (
            <FiqhQuoteItem citation={quote.citation} key={quote.number} number={quote.number} quote={quote.quote} />
          ))
        : null}
      {section.status === 'nearest' ? (
        <UiText style={[arabicTextDirection, { lineHeight: 24 }]} tone="muted" variant="subhead">
          {t('fiqh.nearest', { places: section.nearest.join('، ') })}
        </UiText>
      ) : null}
      {section.status === 'none' ? (
        <UiText style={arabicTextDirection} tone="muted" variant="subhead">
          {t('fiqh.none')}
        </UiText>
      ) : null}
      <FiqhDevNote lines={devLines} testID={`${id}-dev`} />
    </View>
  );
}
