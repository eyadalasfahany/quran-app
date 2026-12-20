import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale, formatPercent } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, UiText, V2Card, V2Ring, v2ToneColors, type IconName } from '@/shared/ui';

/**
 * The «تابع الأذكار» card in the continue grid (frame MenuV3): a V2Card with a gold icon tile and the progress ring with
 * its percent, then the scope's title and its count line. Opens the Azkar reader through `onPress`.
 */
export function MenuResumeAzkarCard({
  caption,
  title,
  preview,
  progress,
  icon,
  onPress,
  testID,
}: {
  caption: string;
  title: string;
  preview: string;
  /** 0 to 1. */
  progress: number;
  icon: IconName;
  onPress: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;
  const { tile, ink } = v2ToneColors(colors, 'gold');

  return (
    <V2Card
      accessibilityLabel={t('common.a11yTriple', { label: caption, title, detail: preview })}
      onPress={onPress}
      style={{ flex: 1, gap: 10 }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: tile,
            borderRadius: theme.radius.md,
            height: 40,
            justifyContent: 'center',
            width: 40,
          }}
        >
          <Icon color={ink} name={icon} size={20} />
        </View>
        <V2Ring fill={colors.gold} progress={progress} size={44} stroke={4} testID={`${testID}-ring`}>
          <UiText style={{ color: colors.gold, fontSize: 10 }} variant="caption">
            {formatPercent(Math.round(progress * 100), locale)}
          </UiText>
        </V2Ring>
      </View>
      <UiText variant="displaySm">{title}</UiText>
      <UiText style={{ fontSize: 11 }} testID={`${testID}-preview`} tone="muted" variant="caption">
        {preview}
      </UiText>
    </V2Card>
  );
}
