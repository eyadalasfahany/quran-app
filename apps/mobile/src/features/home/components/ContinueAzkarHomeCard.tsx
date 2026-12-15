import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, V2ProgressBar } from '@/shared/ui';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

export type ContinueAzkarHomeResume = {
  caption: string;
  title: string;
  /** The count line, such as «٢ من ٣». */
  preview: string;
  /** 0 to 1. */
  progress: number;
};

/**
 * Home's «تابع الأذكار» row (frame «HomeV2», ADR 0116). It sits inside the progress card under a hairline (see
 * DailyProgressCard) and resumes the reader at the first incomplete unit. Nothing is drawn with no resume.
 */
export function ContinueAzkarHomeCard({
  resume,
  onPress,
  testID = 'home-continue-azkar',
}: {
  resume: ContinueAzkarHomeResume | null;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (resume === null) {
    return null;
  }

  return (
    <Pressable
      accessibilityLabel={t('common.a11yTriple', { label: resume.caption, title: resume.title, detail: resume.preview })}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: theme.size.touchTarget }, pressed ? { opacity: theme.opacity.pressed } : null]}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
        <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 6 }}>
            <UiText tone="muted" variant="caption">
              {resume.caption}
            </UiText>
            <UiText testID={`${testID}-title`} variant="subhead" weight={600}>
              {resume.title}
            </UiText>
          </View>
          <UiText tone="muted" variant="caption">
            {resume.preview}
          </UiText>
        </View>
        <V2ProgressBar progress={resume.progress} testID={`${testID}-progress`} />
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconSm} />
    </Pressable>
  );
}
