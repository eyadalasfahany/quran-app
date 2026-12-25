import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, V2Card, V2ProgressBar } from '@/shared/ui';

import { azkarTileIcon } from '../art/home-v2-art';

import { HomeCardTitle } from './HomeCardTitle';

const AZKAR_ICON = { xml: azkarTileIcon };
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
 * Home's «تابع الأذكار» card (frame «HomeV3», ADR 0153): its big title, then the session with its count and bar. The whole
 * card resumes the reader at the first incomplete unit. Nothing is drawn with no resume.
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
    <V2Card
      accessibilityLabel={t('common.a11yTriple', { label: resume.caption, title: resume.title, detail: resume.preview })}
      onPress={onPress}
      style={{ gap: theme.space[3], paddingHorizontal: 18 }}
      testID={testID}
    >
      <HomeCardTitle icon={AZKAR_ICON} title={resume.caption} />
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], minHeight: theme.size.touchTarget }}>
        <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 6, justifyContent: 'space-between' }}>
            <UiText style={{ flexShrink: 1 }} testID={`${testID}-title`} variant="subhead" weight={600}>
              {resume.title}
            </UiText>
            <UiText tone="muted" variant="caption">
              {resume.preview}
            </UiText>
          </View>
          <V2ProgressBar progress={resume.progress} testID={`${testID}-progress`} />
        </View>
        <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconSm} />
      </View>
    </V2Card>
  );
}
