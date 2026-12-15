import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { reciterInitial } from '../player-view';

const AVATAR_SIZE = 48;

// The current reciter (ADR 0116 decision 5): the initial in a round avatar, the name, and «تغيير» to the reciter list
// below. The list is not changed here; the change button only brings it into view.
export function PlayerCurrentReciterCard({
  name,
  onChange,
  testID,
}: {
  name: string;
  onChange: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const initial = reciterInitial(name);

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: 22,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[3],
        padding: theme.space[3],
      }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: palette.glassFill,
          borderRadius: AVATAR_SIZE / 2,
          height: AVATAR_SIZE,
          justifyContent: 'center',
          width: AVATAR_SIZE,
        }}
      >
        <UiText style={{ color: palette.accent }} variant="title" weight={600}>
          {initial}
        </UiText>
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText style={{ color: palette.muted }} variant="caption">
          {t('player.reciter')}
        </UiText>
        <UiText variant="subhead" weight={600}>
          {name}
        </UiText>
      </View>
      <Pressable
        accessibilityLabel={`${t('player.change')}: ${name}`}
        accessibilityRole="button"
        onPress={onChange}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: pressed ? palette.glassStroke : palette.glassFill,
          borderRadius: theme.radius.pill,
          flexDirection: 'row',
          gap: theme.space[1],
          minHeight: theme.size.touchTarget,
          paddingHorizontal: theme.space[3],
        })}
        testID={testID ? `${testID}-change` : undefined}
      >
        <UiText style={{ color: palette.accent }} variant="label" weight={600}>
          {t('player.change')}
        </UiText>
      </Pressable>
    </View>
  );
}
