import { useRef, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, findNodeHandle, Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';
import { UiText } from '@/shared/ui/UiText';

import { INTRO_ICON } from '../art/intro-icons';
import type { BadgeArt } from '../art/badge-images';

import { BadgeMedal } from './BadgeMedal';
import { RewardsIntroPoint } from './RewardsIntroPoint';

/** The space between the sheet's blocks, as the frame draws it. */
const GAP = 14;
/** The intro's medal: the platinum mushaf, drawn 44 pt (screens/frames/rewards, RewardsIntro). */
const MEDAL_ART: BadgeArt = 'mushaf';

/**
 * The one-time intro to «الأوسمة والمواظبة» (screens/frames/rewards, RewardsIntro): a bottom sheet over the dimmed Home,
 * with the feature's medal, one line of purpose, three points and two actions. «حسنًا» closes it; «عرض الأوسمة» closes it
 * and then opens the rewards screen (`onOpenRewards`, called once the sheet has hidden). The scrim and the back gesture
 * close it like «حسنًا». The medal is decorative: the title is what a screen reader announces first.
 */
export function RewardsIntroDialog({
  visible,
  onClose,
  onOpenRewards,
  onHidden,
  testID = 'rewards-intro',
}: {
  visible: boolean;
  onClose: () => void;
  onOpenRewards: () => void;
  /** After the sheet has fully hidden, on both platforms. */
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const titleRef = useRef<ComponentRef<typeof View>>(null);

  // VoiceOver and TalkBack start on the title once the sheet is on screen.
  const focusTitle = () => {
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  return (
    <ModalSheet
      footer={
        <>
          <V2PillButton chevron={false} fullWidth label={t('rewards.intro.ok')} onPress={onClose} testID={`${testID}-ok`} />
          <Pressable
            accessibilityLabel={t('rewards.intro.view')}
            accessibilityRole="link"
            onPress={onOpenRewards}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 44,
            }}
            testID={`${testID}-open`}
          >
            <UiText style={{ color: colors.brand, fontSize: 16 }} variant="body" weight={600}>
              {t('rewards.intro.view')}
            </UiText>
          </Pressable>
        </>
      }
      gap={GAP}
      header={
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <BadgeMedal art={MEDAL_ART} size={44} state="earned" tier="platinum" testID={`${testID}-medal`} />
          </View>
          <View accessible accessibilityRole="header" ref={titleRef} style={{ flex: 1 }} testID={`${testID}-title`}>
            <UiText style={{ fontSize: 24, lineHeight: 42 }} variant="displaySm" weight={700}>
              {t('rewards.intro.title')}
            </UiText>
          </View>
        </View>
      }
      onClose={onClose}
      onHidden={onHidden}
      onShow={focusTitle}
      testID={testID}
      visible={visible}
    >
      <UiText style={{ fontSize: 15, lineHeight: 24 }} tone="muted" variant="body">
        {t('rewards.intro.body')}
      </UiText>
      <V2ListGroup testID={`${testID}-points`}>
        <RewardsIntroPoint
          body={t('rewards.intro.pageBody')}
          icon={INTRO_ICON.page}
          testID={`${testID}-point-page`}
          title={t('rewards.intro.pageTitle')}
          tone="green"
        />
        <RewardsIntroPoint
          body={t('rewards.intro.missedBody')}
          icon={INTRO_ICON.missed}
          testID={`${testID}-point-missed`}
          title={t('rewards.intro.missedTitle')}
          tone="gold"
        />
        <RewardsIntroPoint
          body={t('rewards.intro.badgesBody')}
          icon={INTRO_ICON.badges}
          testID={`${testID}-point-badges`}
          title={t('rewards.intro.badgesTitle')}
          tone="neutral"
        />
      </V2ListGroup>
    </ModalSheet>
  );
}
