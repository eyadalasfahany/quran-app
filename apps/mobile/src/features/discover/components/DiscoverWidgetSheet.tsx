import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { WidgetAddTrigger } from '@/features/widgets/components/WidgetAddTrigger';
import { UiText, V2IconTile, V2PillButton, type IconName } from '@/shared/ui';

import { DiscoverWidgetStepCard } from './DiscoverWidgetStepCard';

type WidgetStepKey =
  | 'widgetsHelp.ios.step1'
  | 'widgetsHelp.ios.step2'
  | 'widgetsHelp.ios.step3'
  | 'widgetsHelp.android.step1'
  | 'widgetsHelp.android.step2';

// Steps and copy reuse the Settings widgets help (`widgetsHelp`), so the two never drift apart.
// The third Android step points at the pin button on that page, so it is not repeated here.
const IOS_STEPS: readonly WidgetStepKey[] = ['widgetsHelp.ios.step1', 'widgetsHelp.ios.step2', 'widgetsHelp.ios.step3'];
const ANDROID_STEPS: readonly WidgetStepKey[] = ['widgetsHelp.android.step1', 'widgetsHelp.android.step2'];
// The widget's icon is the Tools row's grid (screens/frames/redesign-v2/OnboardingV2Tour), as the tile beside the title.
const WIDGET_ICON: IconName = { ios: 'square.grid.2x2', android: 'widgets' };

/**
 * The «أضف الودجت» sheet (ADR 0053, DiscoverWidgetSheet; Redesign v2 frame DiscoverV2WidgetSheet). A 44 pt tile and the
 * title, the body, the iPhone and Android steps, the add-widget control, and a full-width «تم». «تم» reads it: `onRead`
 * ticks the row. Tapping the scrim or pressing back closes it without ticking.
 */
export function DiscoverWidgetSheet({
  visible,
  onRead,
  onClose,
}: {
  visible: boolean;
  onRead: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <ModalSheet
      footer={
        <V2PillButton
          chevron={false}
          fullWidth
          label={t('discover.widget.action')}
          onPress={onRead}
          testID="discover-widget-read"
        />
      }
      gap={theme.space[4]}
      header={
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
          <V2IconTile icon={WIDGET_ICON} />
          <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 24, lineHeight: 32 }} variant="displayMd">
            {t('discover.widget.title')}
          </UiText>
        </View>
      }
      onClose={onClose}
      testID="discover-widget"
      visible={visible}
    >
      <UiText tone="muted" variant="body">
        {t('widgetsHelp.intro')}
      </UiText>
      <DiscoverWidgetStepCard steps={IOS_STEPS.map((step) => t(step))} testID="discover-widget-ios" title={t('widgetsHelp.sections.ios')} />
      <DiscoverWidgetStepCard
        steps={ANDROID_STEPS.map((step) => t(step))}
        testID="discover-widget-android"
        title={t('widgetsHelp.sections.android')}
      />
      <WidgetAddTrigger catalogId="nextPrayer" testID="discover-widget-add" />
    </ModalSheet>
  );
}
