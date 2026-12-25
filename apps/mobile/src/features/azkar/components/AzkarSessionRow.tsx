import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ArchNumberBadge, Icon, UiText, useContrastColors } from '@/shared/ui';

import { AzkarNowChip } from './AzkarNowChip';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

/**
 * One of the day's Azkar sessions (ADR 0149 §4, frame «AzkarHomeV2»): the arch number badge (its outline fills with gold as
 * the session is read, and a check when done), the title over a second line (the topic count, the progress or «اكتملت»),
 * then a chevron. The spoken label is the title with the progress, and «مكتمل» once the session is done. The row sits in
 * a V2 list group, which draws the dividers between rows. The session due now carries a «الآن» mark after its title.
 */
export function AzkarSessionRow({
  number,
  title,
  subtitle,
  progressText,
  fraction,
  completed,
  current = false,
  onPress,
  testID = 'azkar-session-row',
}: {
  /** The session's position, 1 to 5, drawn in the badge. */
  number: number;
  title: string;
  /** The visible second line. */
  subtitle: string;
  /** The count the spoken label gives, «١٢ من ٢٤». */
  progressText: string;
  fraction: number;
  completed: boolean;
  /** The session due now (the time of day): marked «الآن» and read as such. */
  current?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const spokenTitle = current ? t('common.a11yPair', { label: title, title: t('azkar.browse.now') }) : title;
  const label = completed
    ? t('common.a11yTriple', { label: spokenTitle, title: progressText, detail: t('azkar.browse.completed') })
    : t('common.a11yPair', { label: spokenTitle, title: progressText });

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[3],
      })}
      testID={testID}
    >
      <ArchNumberBadge
        done={completed}
        number={number}
        progress={!completed && fraction > 0 ? fraction : undefined}
        testID={`${testID}-ring`}
      />
      <View style={{ flex: 1, gap: theme.space[1], minWidth: 0 }} testID={`${testID}-text`}>
        <View style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] }}>
          <UiText variant="body" weight={600}>
            {title}
          </UiText>
          {current ? <AzkarNowChip testID={`${testID}-now`} /> : null}
        </View>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID={`${testID}-chevron`} />
    </Pressable>
  );
}
