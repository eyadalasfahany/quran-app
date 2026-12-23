import { useRef, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, findNodeHandle, Pressable, useWindowDimensions, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { TALL_SHEET_RATIO } from '@/features/reader/form-sheet';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import type { BadgeTier } from '../art/badge-images';
import { badgeGoal, badgeTitle } from '../badge-copy';
import type { BadgeView, Celebration } from '../state/contract';
import { shareBadge } from '../share';

import { BadgeCelebration } from './BadgeCelebration';
import { BadgeTierDots } from './BadgeTierDots';
import { EarnedBadgeRow } from './EarnedBadgeRow';

/** The space between the sheet's blocks, as the frame draws it. */
const GAP = 14;
/** The window height from which the opening height holds the medal, the badge's name and the buttons. */
const TALL_ENOUGH = 710;
const SHARE: IconName = { ios: 'square.and.arrow.up', android: 'share' };

// The eyebrow names the tier of the first badge («وسام ذهبي جديد»).
const TIER_TITLE_KEYS = {
  bronze: 'rewards.earned.titleBronze',
  silver: 'rewards.earned.titleSilver',
  gold: 'rewards.earned.titleGold',
  platinum: 'rewards.earned.titlePlatinum',
} as const satisfies Record<BadgeTier, string>;

/**
 * The badge-earned sheet (screens/frames/rewards, BadgeEarnedSheet): a bottom sheet over the dimmed screen. For a batch of
 * badges it shows the first one large (its medal popping in with the burst, its tier, title, pips and one line), then
 * every other badge of the batch in a list. Everything between the grabber and the buttons scrolls when it does not fit
 * (a large text size, a landscape phone), so none is left out or replaces another, and the buttons stay on screen.
 * «حسنًا» closes it; «مشاركة» shares the first badge's title. A backfill summary has no medal and only the count.
 * The scrim, the back gesture and «حسنًا» all call `onClose`; the parent marks the shown badges celebrated then.
 */
export function BadgeEarnedDialog({
  visible,
  celebration,
  onClose,
  onHidden,
  testID = 'badge-earned',
}: {
  visible: boolean;
  celebration: Celebration | null;
  onClose: () => void;
  /** After the sheet has fully hidden, on both platforms. */
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { height: windowHeight } = useWindowDimensions();
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const { colors } = theme;

  // VoiceOver and TalkBack start on the title once the sheet is on screen.
  const focusTitle = () => {
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  const badges: readonly BadgeView[] = celebration?.kind === 'badges' ? celebration.badges : [];
  const hero = badges[0];
  const others = badges.slice(1);
  const otherCount = formatNumber(others.length, locale);

  let body: ReactNode = null;
  if (celebration?.kind === 'backfill') {
    const count = formatNumber(celebration.count, locale);
    body = (
      <View style={{ alignItems: 'center', gap: 6 }}>
        <View accessible accessibilityRole="header" ref={titleRef} testID={`${testID}-title`}>
          <UiText align="center" style={{ fontSize: 28, lineHeight: 49 }} variant="displaySm" weight={700}>
            {String(t('rewards.earned.backfillTitle', { count: celebration.count, formatted: count } as never))}
          </UiText>
        </View>
        <UiText align="center" style={{ fontSize: 15, lineHeight: 24 }} tone="muted" variant="body">
          {t('rewards.earned.backfillBody')}
        </UiText>
      </View>
    );
  } else if (hero !== undefined) {
    const title = badgeTitle(t, locale, hero.def);
    body = (
      <>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <BadgeCelebration art={hero.def.art} tier={hero.def.tier} testID={`${testID}-medal`} />
          <UiText style={{ color: colors.gold, fontSize: 13 }} variant="caption" weight={500}>
            {String(t(TIER_TITLE_KEYS[hero.def.tier] as never))}
          </UiText>
          <View accessible accessibilityRole="header" ref={titleRef} style={{ alignSelf: 'stretch' }} testID={`${testID}-title`}>
            <UiText align="center" style={{ fontSize: 28, lineHeight: 49 }} variant="displaySm" weight={700}>
              {title}
            </UiText>
          </View>
          <BadgeTierDots tier={hero.def.tier} testID={`${testID}-pips`} />
          <UiText align="center" style={{ fontSize: 15, lineHeight: 24 }} tone="muted" variant="body">
            {badgeGoal(t, locale, hero.def)}
          </UiText>
        </View>
        {others.length > 0 ? (
          <View style={{ gap: 14 }} testID={`${testID}-others`}>
            <UiText style={{ fontSize: 13 }} tone="muted" variant="caption" weight={600}>
              {String(t('rewards.earned.others', { count: others.length, formatted: otherCount } as never))}
            </UiText>
            <V2ListGroup>
              {others.map((badge) => (
                <EarnedBadgeRow
                  art={badge.def.art}
                  key={badge.def.id}
                  testID={`${testID}-other-${badge.def.id}`}
                  tier={badge.def.tier}
                  title={badgeTitle(t, locale, badge.def)}
                />
              ))}
            </V2ListGroup>
          </View>
        ) : null}
      </>
    );
  }

  const shareTitle = hero !== undefined ? badgeTitle(t, locale, hero.def) : null;

  return (
    <ModalSheet
      footer={
        celebration === null ? null : (
          // Side by side, so half the window has room for the medal above them.
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
            <View style={{ flex: 1 }}>
              <V2PillButton chevron={false} fullWidth label={t('rewards.earned.ok')} onPress={onClose} testID={`${testID}-ok`} />
            </View>
            {shareTitle !== null ? (
              <Pressable
                accessibilityLabel={t('rewards.earned.share')}
                accessibilityRole="button"
                onPress={() => shareBadge(shareTitle)}
                style={{ alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center', minHeight: 44, paddingHorizontal: theme.space[3] }}
                testID={`${testID}-share`}
              >
                <Icon color={colors.brand} name={SHARE} size={18} />
                <UiText style={{ color: colors.brand, fontSize: 16 }} variant="body" weight={600}>
                  {t('rewards.earned.share')}
                </UiText>
              </Pressable>
            ) : null}
          </View>
        )
      }
      gap={GAP}
      // The opening height of a small window cannot hold the medal and its name, so there the sheet opens at full.
      initialDetent={windowHeight < TALL_ENOUGH ? 'full' : 'mid'}
      openRatio={TALL_SHEET_RATIO}
      onClose={onClose}
      onHidden={onHidden}
      onShow={focusTitle}
      testID={testID}
      visible={visible}
    >
      {body}
    </ModalSheet>
  );
}
