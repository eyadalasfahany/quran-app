import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatWeekdayDate } from '@/core/i18n/dates';
import { useTheme } from '@/core/theme';
import { MENU_MOON_ICON } from '@/features/moon/components/MenuMoonCard';
import { MoonPhaseDisc } from '@/features/moon/components/MoonPhaseDisc';
import { moonStateAt } from '@/features/moon/data/moon-state';
import { Icon, UiText, V2Card, v2ToneColors } from '@/shared/ui';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
// As the frame (MenuV3): the 64 pt moon art with a 36 pt disc in its glow, and the 32 pt icon tile of the moon row.
const MOON_ART = 64;
const MOON_DISC = 36;
const ROW_TILE = 32;
// No radius token is 10, so the row tile's radius is local, as the frame draws it.
const ROW_TILE_RADIUS = 10;
// The calendar pill is 32 pt tall in the frame; the slop brings its target to 44.
const PILL_SLOP = 6;

/**
 * The التقويم card (frame MenuV3): one rose-washed V2Card split by a hairline into two halves, each pressable. The Hijri
 * half (the Amiri date, today's Gregorian line and today's moon) shows only with `hijriDate`; without it the moon half
 * takes the whole card. The moon half carries the «التقويم» pill, which opens the Hijri calendar too.
 */
export function MenuCalendarCard({
  hijriDate,
  onHijriPress,
  moonPreview,
  onMoonPress,
  now = new Date(),
}: {
  /** Today's Hijri date in the locale's digits; omitted where the platform has no Hijri calendar. */
  hijriDate?: string;
  onHijriPress: () => void;
  moonPreview: string;
  onMoonPress: () => void;
  now?: Date;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;
  const { tile, ink } = v2ToneColors(colors, 'rose');
  const gregorian = formatWeekdayDate(now, locale);
  const moon = moonStateAt(now);

  return (
    <V2Card
      style={{
        backgroundImage: `linear-gradient(149deg, ${tile} 0%, ${colors.surfaceRaised} 71%)`,
        borderColor: tile,
      }}
    >
      {hijriDate ? (
        <>
          <Pressable
            accessibilityLabel={t('hijri.menu.a11y', { date: hijriDate })}
            accessibilityRole="button"
            onPress={onHijriPress}
            style={({ pressed }) => [
              { alignItems: 'center', flexDirection: 'row', gap: theme.space[3] },
              pressed ? { opacity: theme.opacity.pressed } : null,
            ]}
            testID="menu-card-hijri"
          >
            <View style={{ flex: 1, gap: theme.space[1] }}>
              <UiText style={{ color: ink }} variant="caption">
                {t('hijri.menu.title')}
              </UiText>
              <UiText variant="displayMd">{hijriDate}</UiText>
              <UiText tone="muted" variant="caption">
                {gregorian}
              </UiText>
            </View>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                alignItems: 'center',
                backgroundImage: `radial-gradient(circle, ${tile} 55%, transparent 100%)`,
                borderRadius: MOON_ART / 2,
                height: MOON_ART,
                justifyContent: 'center',
                width: MOON_ART,
              }}
              testID="menu-card-hijri-moon"
            >
              <MoonPhaseDisc illumination={moon.illumination} size={MOON_DISC} waxing={moon.waxing} />
            </View>
          </Pressable>
          <View style={{ backgroundColor: tile, height: theme.stroke.hairline, marginVertical: theme.space[3] }} />
        </>
      ) : null}
      <Pressable
        accessibilityLabel={t('moon.menu.a11y', { preview: moonPreview })}
        accessibilityRole="button"
        onPress={onMoonPress}
        style={({ pressed }) => [
          { alignItems: 'center', flexDirection: 'row', gap: theme.space[2] },
          pressed ? { opacity: theme.opacity.pressed } : null,
        ]}
        testID="menu-card-moon"
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            alignItems: 'center',
            backgroundColor: tile,
            borderRadius: ROW_TILE_RADIUS,
            height: ROW_TILE,
            justifyContent: 'center',
            width: ROW_TILE,
          }}
          testID="menu-card-moon-tile"
        >
          <Icon color={ink} name={MENU_MOON_ICON} size={16} />
        </View>
        <View style={{ flex: 1 }}>
          <UiText variant="subhead" weight={500}>
            {t('moon.menu.title')}
          </UiText>
          <UiText testID="menu-card-moon-preview" tone="muted" variant="caption">
            {moonPreview}
          </UiText>
        </View>
        {hijriDate ? (
          <Pressable
            accessibilityLabel={t('hijri.menu.title')}
            accessibilityRole="button"
            hitSlop={PILL_SLOP}
            onPress={onHijriPress}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                backgroundColor: tile,
                borderRadius: theme.radius.pill,
                flexDirection: 'row',
                gap: theme.space[1],
                minHeight: ROW_TILE,
                paddingHorizontal: theme.space[2],
              },
              pressed ? { opacity: theme.opacity.pressed } : null,
            ]}
            testID="menu-card-calendar-pill"
          >
            <UiText style={{ color: ink }} variant="caption">
              {t('menu.sections.calendar')}
            </UiText>
            <Icon color={ink} mirrorInRtl name={CHEVRON} size={12} />
          </Pressable>
        ) : null}
      </Pressable>
    </V2Card>
  );
}
