import { I18nManager, View } from 'react-native';

import { CollectionCover } from '@/shared/ui';

// Frame HadithHomeV2New: the two covers behind are tilted 8 degrees outward, the one in front is level.
const FAN_WIDTH = 200;
const FAN_HEIGHT = 138;
const BEHIND_TOP = 16;
const BEHIND_EDGE = 6;
const FRONT_START = 52;
const TILT = '8deg';

export type FanCover = { slug: string | null; title: string | null };

/**
 * Three covers in a fan for the index arch when nothing is read yet (frame HadithHomeV2New). `covers` runs behind-left,
 * behind-right (as the Arabic page shows them), then front. Decorative: the screen reader skips the whole fan, the title beside it names the hadith.
 */
export function HadithCoverFan({
  covers,
  testID = 'hadith-cover-fan',
}: {
  covers: readonly [FanCover, FanCover, FanCover];
  testID?: string;
}) {
  const [left, right, front] = covers;
  // The sides mirror with the layout but a rotation does not, so the tilt is turned to lean outward in both.
  const rtl = I18nManager.isRTL;

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: FAN_HEIGHT, width: FAN_WIDTH }} testID={testID}>
      <View style={{ end: BEHIND_EDGE, position: 'absolute', top: BEHIND_TOP, transform: [{ rotate: rtl ? `-${TILT}` : TILT }] }}>
        <CollectionCover size="rail" slug={left.slug} testID={`${testID}-left`} title={left.title} />
      </View>
      <View style={{ position: 'absolute', start: BEHIND_EDGE, top: BEHIND_TOP, transform: [{ rotate: rtl ? TILT : `-${TILT}` }] }}>
        <CollectionCover size="rail" slug={right.slug} testID={`${testID}-right`} title={right.title} />
      </View>
      <View style={{ position: 'absolute', start: FRONT_START, top: 0 }}>
        <CollectionCover size="header" slug={front.slug} testID={`${testID}-front`} title={front.title} />
      </View>
    </View>
  );
}
