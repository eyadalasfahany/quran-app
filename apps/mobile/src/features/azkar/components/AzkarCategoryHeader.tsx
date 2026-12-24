import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { IconButton, SceneHeader, UiText, V2ProgressBar } from '@/shared/ui';

const BELL = { ios: 'bell', android: 'notifications' } as const;

/**
 * The category screen's header (screens/, #AzkarCategoryV2; ADR 0149): back, the category name and the sourced line
 * («حصن المسلم · ٢٤ ذكرًا») over the scene band, a bell at the end, and under it the gold progress bar with «١٢ من ٢٤».
 * A chapter has no Arabic title in production, so the name is always the localised category label.
 */
export function AzkarCategoryHeader({
  title,
  sourceLine,
  progressText,
  fraction,
  onBack,
  onRemind,
  testID = 'azkar-category-header',
}: {
  title: string;
  sourceLine: string;
  progressText: string;
  fraction: number;
  onBack: () => void;
  /** Opens the reminder sheet for this category (the bell). Omitted, the header has no bell. */
  onRemind?: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ gap: theme.space[3] }}>
      <SceneHeader
        leadingLabel={t('azkar.browse.back')}
        onLeading={onBack}
        subtitle={sourceLine}
        testID={testID}
        title={title}
        trailing={
          onRemind ? (
            <IconButton
              icon={BELL}
              label={t('azkar.reminders.title')}
              onPress={onRemind}
              testID={`${testID}-remind`}
              variant="raised"
            />
          ) : undefined
        }
      />
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        <View style={{ flex: 1 }}>
          <V2ProgressBar accessible height={3} progress={fraction} testID={`${testID}-bar`} />
        </View>
        <UiText tone="muted" variant="caption" weight={600}>
          {progressText}
        </UiText>
      </View>
    </View>
  );
}
