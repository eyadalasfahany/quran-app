import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2ProgressBar } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

/**
 * One of the two summary tiles of «لوحتي»: a 44 pt leading mark (the badge medal), the title (15 semibold), a subtitle
 * (12, muted) and a 5 pt gold progress bar. Each tile opens its own screen. The mark is decorative: the tile speaks.
 */
export function DashboardTile({
  leading,
  title,
  subtitle,
  progress,
  onPress,
  testID,
}: {
  leading: ReactNode;
  title: string;
  subtitle: string;
  /** 0 to 1. */
  progress: number;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();

  return (
    <V2Card
      accessibilityLabel={`${title}${spokenComma(locale)}${subtitle}`}
      onPress={onPress}
      style={{ flex: 1, gap: 8, padding: 14 }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] + 2 }}>
        <View style={{ height: 44, width: 44 }} testID={testID ? `${testID}-icon` : undefined}>
          {leading}
        </View>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText variant="subhead" weight={600}>
            {title}
          </UiText>
          <UiText tone="muted" variant="label">
            {subtitle}
          </UiText>
        </View>
      </View>
      <V2ProgressBar progress={progress} testID={testID ? `${testID}-bar` : undefined} tone="gold" />
    </V2Card>
  );
}
