import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

// Frame AyahShareImage (the range card). The 44 × 44 round buttons and the 8 / 10 padding have no token, so they stay
// local. The label is the caption variant (13 pt), the nearest UiText size to the frame's 13 pt footnote.
const BUTTON_SIZE = 44; // 44 pt, not the frame's 40: the HIG minimum touch target (apple-design skill).
const BUTTON_RADIUS = 22;
const PADDING_Y = 8;
const PADDING_X = 10;
const VALUE_MIN_WIDTH = 30;

const MINUS = { ios: 'minus', android: 'remove' } as const;
const PLUS = { ios: 'plus', android: 'add' } as const;

/**
 * One end of the ayah range: a short label, a «−» button, the number and a «+» button, on the card's surface (ADR 0120
 * item 7). A button with no callback is disabled: a surface fill and a dimmed icon.
 */
export function AyahRangeStepper({
  label,
  name,
  value,
  onDecrease,
  onIncrease,
  testID = 'ayah-range-stepper',
}: {
  label: string;
  /** The name the buttons speak, for example «من الآية». */
  name: string;
  value: number;
  onDecrease?: () => void;
  onIncrease?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();

  const stepButton = (which: 'decrease' | 'increase', icon: IconName, callback: (() => void) | undefined) => {
    const disabled = callback === undefined;
    return (
      <Pressable
        accessibilityLabel={t(`reader.share.${which}`, { label: name })}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={callback}
        style={{
          alignItems: 'center',
          backgroundColor: disabled ? theme.colors.surface : theme.colors.surfaceRaised,
          borderColor: colors.cardStroke,
          borderRadius: BUTTON_RADIUS,
          borderWidth: theme.stroke.hairline,
          height: BUTTON_SIZE,
          justifyContent: 'center',
          width: BUTTON_SIZE,
        }}
        testID={`${testID}-${which}`}
      >
        <View style={{ opacity: disabled ? 0.4 : 1 }}>
          <Icon color={theme.colors.ink} name={icon} size={theme.size.iconMd} />
        </View>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        alignItems: 'center',
        flex: 1,
        flexDirection: 'row',
        gap: theme.space[1],
        minWidth: 0,
        paddingHorizontal: PADDING_X,
        paddingVertical: PADDING_Y,
      }}
      testID={testID}
    >
      <UiText style={{ flex: 1 }} tone="muted" variant="caption" weight={500}>
        {label}
      </UiText>
      {stepButton('decrease', MINUS, onDecrease)}
      <UiText
        accessibilityLiveRegion="polite"
        align="center"
        style={{ minWidth: VALUE_MIN_WIDTH, fontVariant: ['tabular-nums'] }}
        testID={`${testID}-value`}
        variant="headline"
        weight={600}
      >
        {formatNumber(value, locale)}
      </UiText>
      {stepButton('increase', PLUS, onIncrease)}
    </View>
  );
}
