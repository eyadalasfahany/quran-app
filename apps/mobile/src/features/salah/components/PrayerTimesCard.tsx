import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2GroupTitle, V2ListGroup } from '@/shared/ui';

/**
 * Today's six times (ADR 0057, Redesign v2 ADR 0116): a worship-gold group title above a v2 list group, one row per
 * time with hairline dividers between them. The seasonal card reuses it with its own `title` and a `note` (ADR 0144).
 */
export function PrayerTimesCard({
  children,
  title,
  note,
  testID = 'salah-times',
}: {
  children: ReactNode;
  title?: string;
  /** A caption under the group, muted. */
  note?: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <V2GroupTitle testID={`${testID}-title`} title={title ?? t('salah.timesTitle')} tone="gold" />
      <V2ListGroup testID={`${testID}-card`}>{children}</V2ListGroup>
      {note ? (
        <UiText testID={`${testID}-note`} tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </View>
  );
}
