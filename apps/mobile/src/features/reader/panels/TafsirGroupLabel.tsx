import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { TafsirPanelLayout } from './TafsirPanel';

/**
 * The «English tafsir» label that opens the English group in the chip row. Not tappable. In the side panel it
 * takes a full-width line of its own, so the chips wrap around it.
 */
export function TafsirGroupLabel({
  layout = 'sheet',
  testID = 'tafsir-group-label',
}: {
  layout?: TafsirPanelLayout;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        flexBasis: layout === 'panel' ? '100%' : undefined,
        flexShrink: 0,
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
      }}
      testID={testID}
    >
      <UiText accessibilityRole="header" numberOfLines={1} tone="muted" variant="label" weight={400}>
        {t('reader.tafsir.englishGroup')}
      </UiText>
    </View>
  );
}
