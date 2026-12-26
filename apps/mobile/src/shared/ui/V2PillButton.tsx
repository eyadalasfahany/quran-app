import { Pressable, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };
const CHEVRON_DOWN: IconName = { ios: 'chevron.down', android: 'keyboard_arrow_down' };
// The onboarding footer's and the discover «تم» pills are 52 pt tall when they stretch across the card or sheet.
const FULL_WIDTH_MIN_HEIGHT = 52;

/**
 * The Redesign v2 pill button (ADR 0116): a brand pill, at least 44 pt tall, with the label (15 semibold) and a chevron
 * after it. The chevron flips in Arabic and can be left off (`chevron={false}`, as the onboarding and «تم» frames draw
 * it). `fullWidth` stretches it across its parent and centres the label, 52 pt tall. The brand pair is brandSurface and
 * onBrandSurface, as the frames draw it in dark. `decorative` draws the same pill as a plain view, with no role and
 * hidden from accessibility, for a pill inside a card that is already the button; `onPress` is then not used.
 */
export function V2PillButton({
  label,
  onPress,
  icon,
  testID,
  decorative = false,
  fullWidth = false,
  chevron = true,
  tone = 'brand',
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
  decorative?: boolean;
  fullWidth?: boolean;
  /** `down`: the pill opens a list to choose from (the index's «السورة والآية»). */
  chevron?: boolean | 'down';
  /** `gold`: the dark frames' gold pill with dark-green ink (Index v2 «أكمل القراءة»). `plain`: a raised-surface pill with ink text (99 Names «السابق»). `onHeroGold` and `onHeroOutline`: the two pills of a brand-green card in every theme (HomeV2 «العب مع الآخرين»). */
  tone?: 'brand' | 'gold' | 'plain' | 'onHeroGold' | 'onHeroOutline';
  /** A disabled pill takes no press and is drawn at half opacity. */
  disabled?: boolean;
  /** Read instead of the label, when the label alone does not say what it acts on. */
  accessibilityLabel?: string;
  /** `link` for a pill that opens a web page or a file, not an action on this screen. */
  accessibilityRole?: 'button' | 'link';
}) {
  const theme = useTheme();
  const { colors } = theme;
  const { fill, ink, border } = {
    brand: { fill: colors.brandSurface, ink: colors.onBrandSurface, border: null },
    gold: { fill: colors.goldInk, ink: colors.iconTileEnd, border: null },
    plain: { fill: colors.surfaceRaised, ink: colors.ink, border: colors.line },
    onHeroGold: { fill: colors.heroAccent, ink: colors.iconTileEnd, border: null },
    onHeroOutline: { fill: 'transparent', ink: colors.heroInk, border: colors.onBrandSurfaceMuted },
  }[tone];
  const pill: ViewStyle = {
    alignItems: 'center',
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
    backgroundColor: fill,
    ...(border === null ? null : { borderColor: border, borderWidth: theme.stroke.hairline }),
    borderRadius: theme.radius.pill,
    flexDirection: 'row',
    gap: theme.space[2],
    justifyContent: 'center',
    minHeight: fullWidth ? FULL_WIDTH_MIN_HEIGHT : theme.size.touchTarget,
    paddingHorizontal: theme.space[4],
  };
  const content = (
    <>
      {icon ? <Icon color={ink} name={icon} size={20} /> : null}
      {/* Labels never break mid-word; they shrink a little instead. flexShrink lets a fullWidth pill keep one line. */}
      <UiText
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        numberOfLines={1}
        style={{ color: ink, flexShrink: 1 }}
        variant="subhead"
        weight={600}
      >
        {label}
      </UiText>
      {chevron ? (
        <Icon color={ink} mirrorInRtl={chevron !== 'down'} name={chevron === 'down' ? CHEVRON_DOWN : CHEVRON} size={16} testID={testID ? `${testID}-chevron` : undefined} />
      ) : null}
    </>
  );

  if (decorative) {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={pill} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pill, disabled ? { opacity: 0.5 } : pressed ? { opacity: theme.opacity.pressed } : null]}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
