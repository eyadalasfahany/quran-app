import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { GlassSurface, UiText, useContrastColors } from '@/shared/ui';

import { SHEET_CARD_MAX_WIDTH } from '../form-sheet';

export function AyahStepper({
  onPrevious,
  onNext,
  testID = 'ayah-stepper',
}: {
  // Undefined at the first or last ayah, which disables that side.
  onPrevious?: () => void;
  onNext?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const previous = (
    <StepButton
      disabled={!onPrevious}
      label={t('reader.tafsir.previous')}
      onPress={() => onPrevious?.()}
      testID={`${testID}-previous`}
    />
  );
  const next = (
    <StepButton
      disabled={!onNext}
      label={t('reader.tafsir.next')}
      onPress={() => onNext?.()}
      testID={`${testID}-next`}
    />
  );

  // Floats over the sheet, centred, and never wider than half the sheet (the frame's shrink-to-fit).
  return (
    <View
      pointerEvents="box-none"
      style={{ alignItems: 'center', bottom: theme.size.pillInset, left: 0, position: 'absolute', right: 0 }}
      testID={testID}
    >
      {/* On the full-width iPad sheet the bar stays as wide as on a card, so it covers less of the text. */}
      <View
        pointerEvents="box-none"
        style={{ alignItems: 'center', maxWidth: SHEET_CARD_MAX_WIDTH, width: '100%' }}
        testID={`${testID}-column`}
      >
        <GlassSurface interactive
          radius="pill"
          style={{
            alignItems: 'center',
            flexDirection: 'row',
            gap: theme.space[1],
            // English labels are longer; Arabic still shrinks to fit.
            maxWidth: '70%',
            padding: theme.space[1],
          }}
          testID={`${testID}-pill`}
        >
          {previous}
          <View
            style={{
              backgroundColor: colors.line,
              height: theme.size.stepDivider,
              width: theme.stroke.hairline,
            }}
          />
          {next}
        </GlassSurface>
      </View>
    </View>
  );
}

function StepButton({
  label,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const tone = disabled ? 'muted' : 'ink';

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        borderRadius: theme.radius.pill,
        flex: 1,
        justifyContent: 'center',
        minHeight: theme.size.controlHeight,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[4],
      })}
      testID={testID}
    >
      <UiText
        adjustsFontSizeToFit
        align="center"
        minimumFontScale={0.8}
        numberOfLines={1}
        scale="bar"
        tone={tone}
        variant="caption"
        weight={600}
      >
        {label}
      </UiText>
    </Pressable>
  );
}
