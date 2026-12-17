import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui';

const CLOSE: IconName = { ios: 'xmark', android: 'close' };
const RESET: IconName = { ios: 'arrow.counterclockwise', android: 'restart_alt' };

/**
 * The misbaha's top row (screens/, #Sibha, SibhaV2): close at the reading start, reset at the end. Both are 44 pt glass
 * discs with a hairline edge. Reset asks the screen to confirm before it clears the count.
 */
export function SibhaTopBar({
  onClose,
  onReset,
  testID = 'sibha-top-bar',
}: {
  onClose: () => void;
  onReset: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const light = theme.name !== 'dark';
  const buttons = [
    { icon: CLOSE, id: 'close', label: t('sibha.close'), onPress: onClose },
    { icon: RESET, id: 'reset', label: t('sibha.reset'), onPress: onReset },
  ];

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }} testID={testID}>
      {buttons.map((button) => (
        <Pressable
          accessibilityLabel={button.label}
          accessibilityRole="button"
          key={button.id}
          onPress={button.onPress}
          style={({ pressed }) => ({
            alignItems: 'center',
            // Figma: raised white discs in light, glass discs in dark.
            backgroundColor: pressed ? theme.colors.glassSelected : light ? theme.colors.surfaceRaised : theme.colors.glassFill,
            borderColor: light ? 'transparent' : theme.colors.glassStroke,
            boxShadow: light ? theme.shadows.card : undefined,
            borderRadius: theme.radius.pill,
            borderWidth: 1,
            height: theme.size.touchTarget,
            justifyContent: 'center',
            width: theme.size.touchTarget,
          })}
          testID={`${testID}-${button.id}`}
        >
          <Icon color={theme.colors.ink} name={button.icon} size={20} testID={`${testID}-${button.id}-icon`} />
        </Pressable>
      ))}
    </View>
  );
}
