import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

import { ReciterCover } from '@/features/home/components/ReciterCover';

import { PLAYER_AVATAR_SVG } from '../art/player-v2-art';
import { usePlayerPalette } from '../hooks/usePlayerPalette';

const AVATAR_SIZE = 48;
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };
const PREVIEW_SIZE = 30;
const PREVIEW_OVERLAP = 10;

// The current reciter (ADR 0116 decision 5, PlayerV2): decorative avatar art, the name, an optional «محمّل» line, and
// «تغيير» with overlapping reciter covers (Home's headphone tile) hinting at the list.
export function PlayerCurrentReciterCard({
  name,
  onChange,
  downloaded = false,
  previewCount = 0,
  testID,
}: {
  name: string;
  onChange: () => void;
  /** When true, shows the downloaded check line if the screen had that state. */
  downloaded?: boolean;
  /** How many other reciters to hint at in the change pill (up to two covers), decorative. */
  previewCount?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const palette = usePlayerPalette();
  const previews = Math.min(2, Math.max(0, previewCount));

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: theme.radius.chipPanel,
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
        style={{ height: AVATAR_SIZE, width: AVATAR_SIZE }}
      >
        <SvgXml height={AVATAR_SIZE} width={AVATAR_SIZE} xml={PLAYER_AVATAR_SVG} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText style={{ color: palette.muted }} variant="caption">
          {t('player.reciter')}
        </UiText>
        <UiText variant="subhead" weight={600}>
          {name}
        </UiText>
        {downloaded ? (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[1] }}>
            <Icon color={palette.accent} name={{ ios: 'checkmark', android: 'check' }} size={12} />
            <UiText style={{ color: palette.accent }} variant="caption" testID={testID ? `${testID}-downloaded` : undefined}>
              {t('player.downloaded')}
            </UiText>
          </View>
        ) : null}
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
          gap: theme.space[2],
          minHeight: theme.size.touchTarget,
          paddingEnd: theme.space[2],
          paddingStart: previews > 0 ? theme.space[2] : theme.space[3],
        })}
        testID={testID ? `${testID}-change` : undefined}
      >
        {previews > 0 ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ height: PREVIEW_SIZE, width: PREVIEW_SIZE + PREVIEW_OVERLAP * (previews - 1) }}
            testID={testID ? `${testID}-preview` : undefined}
          >
            {Array.from({ length: previews }, (_, index) => (
              <ReciterCover
                key={index}
                radius={PREVIEW_SIZE / 2}
                size={PREVIEW_SIZE}
                style={{ borderColor: palette.bg, borderWidth: 2, position: 'absolute', start: index * PREVIEW_OVERLAP, top: 0 }}
                testID={testID ? `${testID}-preview-${index}` : undefined}
              />
            ))}
          </View>
        ) : null}
        <UiText style={{ color: palette.accent }} variant="label" weight={600}>
          {t('player.change')}
        </UiText>
        <Icon color={palette.accent} mirrorInRtl name={CHEVRON} size={14} />
      </Pressable>
    </View>
  );
}