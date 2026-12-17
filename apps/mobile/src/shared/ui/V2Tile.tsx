import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';
import { spokenComma } from './v2-tone';
import { V2Card } from './V2Card';
import { V2IconTile, type TileIcon } from './V2IconTile';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * The Redesign v2 tile (ADR 0116): a home or menu entry. The icon tile sits at the start, the title (15 semibold) and
 * optional subtitle (13, muted) follow, and a chevron closes it. A V2Card look with radius 20 and at least 68 pt tall.
 */
export function V2Tile({
  icon,
  title,
  subtitle,
  onPress,
  testID,
}: {
  icon: TileIcon;
  title: string;
  subtitle?: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();

  return (
    <V2Card
      accessibilityLabel={subtitle ? `${title}${spokenComma(locale)}${subtitle}` : title}
      onPress={onPress}
      style={{
        alignItems: 'center',
        alignSelf: 'stretch',
        borderRadius: theme.radius.lg,
        flex: 1,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 68,
      }}
      testID={testID}
    >
      <V2IconTile icon={icon} />
      <View style={{ flex: 1, gap: 1, minWidth: 0 }}>
        <UiText adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={1} variant="subhead" weight={600}>
          {title}
        </UiText>
        {subtitle ? (
          <UiText numberOfLines={1} tone="muted" variant="caption">
            {subtitle}
          </UiText>
        ) : null}
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </V2Card>
  );
}
