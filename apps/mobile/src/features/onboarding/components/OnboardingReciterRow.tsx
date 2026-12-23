import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ReciterPlayButton } from '@/features/audio/components/ReciterPlayButton';
import { GradientFill, OnboardingRadioCheck, UiText, v2ToneColors } from '@/shared/ui';

const AVATAR = 44;
// The preview button is 44 pt; its slot is 48, the frame's touch size for the row's trailing control.
const PLAY_SLOT = 48;

/**
 * One reciter on the onboarding list (screens/frames/redesign-v2/OnboardingV2Reciter): a radio card with a 44 pt green
 * letter avatar, the name, the style as a gold chip and the end check, and a 48 pt round preview button beside it.
 * Selecting and previewing are separate controls: the card picks the reciter, the button plays a ten-second preview.
 */
export function OnboardingReciterRow({
  name,
  letter,
  selected,
  styleLabel,
  playLabel,
  playHint,
  playing = false,
  starting = false,
  onSelect,
  onPlay,
  testID,
}: {
  name: string;
  letter: string;
  selected: boolean;
  styleLabel: string | null;
  playLabel: string;
  playHint?: string;
  playing?: boolean;
  starting?: boolean;
  onSelect: () => void;
  onPlay: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const avatar = v2ToneColors(colors, 'green');
  const chip = v2ToneColors(colors, 'gold');

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }} testID={testID}>
      <Pressable
        accessibilityLabel={styleLabel ? `${name}, ${styleLabel}` : name}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        onPress={onSelect}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: colors.surfaceRaised,
          borderColor: selected ? colors.goldBright : colors.cardStroke,
          borderRadius: theme.radius.lg,
          borderWidth: selected ? theme.stroke.swatch : theme.stroke.hairline,
          flex: 1,
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 64,
          opacity: pressed ? theme.opacity.pressed : 1,
          overflow: 'hidden',
          paddingHorizontal: theme.space[4],
          paddingVertical: theme.space[2],
        })}
        testID={testID ? `${testID}-select` : undefined}
      >
        {selected ? (
          <GradientFill
            colors={[colors.surfaceRaised, colors.cardGradientEnd]}
            direction="vertical"
            testID={testID ? `${testID}-gradient` : undefined}
          />
        ) : null}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            alignItems: 'center',
            backgroundColor: avatar.tile,
            borderRadius: AVATAR / 2,
            height: AVATAR,
            justifyContent: 'center',
            width: AVATAR,
          }}
          testID={testID ? `${testID}-avatar` : undefined}
        >
          <UiText style={{ color: avatar.ink }} variant="displaySm">
            {letter}
          </UiText>
        </View>
        <View style={{ flex: 1, gap: theme.space[1], minWidth: 0 }}>
          <UiText variant="body" weight={600}>
            {name}
          </UiText>
          {styleLabel ? (
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: chip.tile,
                borderRadius: theme.radius.pill,
                paddingHorizontal: theme.space[2],
                paddingVertical: 2,
              }}
            >
              <UiText style={{ color: chip.ink }} variant="caption" weight={600}>
                {styleLabel}
              </UiText>
            </View>
          ) : null}
        </View>
        <OnboardingRadioCheck selected={selected} />
      </Pressable>
      <View
        style={{ alignItems: 'center', height: PLAY_SLOT, justifyContent: 'center', width: PLAY_SLOT }}
      >
        <ReciterPlayButton
          hint={playHint}
          label={playLabel}
          onPress={onPlay}
          playing={playing}
          progress={null}
          starting={starting}
          testID={testID ? `${testID}-play` : undefined}
        />
      </View>
    </View>
  );
}
