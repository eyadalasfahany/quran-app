import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

import { useSheet } from './sheet-context';

/**
 * A sheet's grabber. Inside a SheetHost it is a button that a screen reader can expand and collapse the sheet with (ADR
 * 0020); outside one it is decoration.
 */
export function SheetGrabberButton({ barStyle, style, testID }: { barStyle: ViewStyle; style: ViewStyle; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sheet = useSheet();
  const accessibility =
    sheet === null
      ? {}
      : {
          accessible: true,
          accessibilityActions: [
            { label: t('reader.sheet.expand'), name: 'expand' },
            { label: t('reader.sheet.collapse'), name: 'collapse' },
          ],
          accessibilityLabel: t('reader.sheet.grabber'),
          accessibilityRole: 'button' as const,
          onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
            if (event.nativeEvent.actionName === 'expand') {
              sheet.expand();
              AccessibilityInfo.announceForAccessibility(t('reader.sheet.expanded'));
            } else if (event.nativeEvent.actionName === 'collapse') {
              sheet.collapse();
              AccessibilityInfo.announceForAccessibility(t('reader.sheet.collapsed'));
            }
          },
        };

  return (
    <View
      {...accessibility}
      style={[{ alignItems: 'center' }, style]}
      testID={testID === undefined ? undefined : `${testID}-grabber-area`}
    >
      <View
        style={{ borderRadius: theme.size.grabberRadius, height: theme.size.grabberHeight, ...barStyle }}
        testID={testID === undefined ? undefined : `${testID}-grabber`}
      />
    </View>
  );
}
