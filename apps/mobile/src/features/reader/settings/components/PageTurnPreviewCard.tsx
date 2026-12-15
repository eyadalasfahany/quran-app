import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

import type { MushafPageTurn } from '../../settings-model';

const CHEVRON_DOWN = { ios: 'chevron.down', android: 'keyboard_arrow_down' } as const;
const CHEVRON_SIDE = { ios: 'chevron.right', android: 'chevron_right' } as const;

export function PageTurnPreviewCard({
  kind,
  selected,
  onPress,
  testID,
}: {
  kind: MushafPageTurn;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const label =
    kind === 'vertical' ? t('reader.settings.pageTurn.vertical') : t('reader.settings.pageTurn.horizontal');
  const a11y =
    kind === 'vertical'
      ? t('reader.settings.pageTurnVerticalA11y')
      : t('reader.settings.pageTurnHorizontalA11y');

  const border = selected ? theme.colors.brand : colors.line;
  const ring = selected ? theme.stroke.hairline : 0;

  return (
    <Pressable
      accessibilityLabel={a11y}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'stretch',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: border,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline + ring,
        flex: 1,
        gap: theme.space[2],
        minHeight: 120,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[3] - ring,
        paddingVertical: theme.space[3] - ring,
      })}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 72 }}
      >
        {kind === 'vertical' ? (
          <View style={{ alignItems: 'center', gap: theme.space[1] }}>
            <View style={{ gap: theme.space[1] }}>
              <View
                style={{
                  backgroundColor: colors.line,
                  borderRadius: theme.radius.sm,
                  height: 28,
                  opacity: 0.45,
                  width: 44,
                }}
              />
              <View
                style={{
                  backgroundColor: colors.line,
                  borderRadius: theme.radius.sm,
                  height: 28,
                  opacity: 0.3,
                  width: 44,
                }}
              />
            </View>
            <Icon color={colors.inkMuted} name={CHEVRON_DOWN} size={18} />
          </View>
        ) : (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            <View
              style={{
                backgroundColor: colors.line,
                borderRadius: theme.radius.sm,
                height: 48,
                opacity: 0.3,
                width: 32,
              }}
            />
            <View
              style={{
                backgroundColor: colors.line,
                borderRadius: theme.radius.sm,
                height: 48,
                opacity: 0.45,
                width: 32,
              }}
            />
            <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON_SIDE} size={18} />
          </View>
        )}
      </View>
      <UiText style={{ textAlign: 'center' }} variant="subhead">
        {label}
      </UiText>
    </Pressable>
  );
}