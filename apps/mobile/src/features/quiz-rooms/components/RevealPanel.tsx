import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const CROSS = { ios: 'xmark', android: 'close' } as const;

/**
 * The answer's verdict after a question closes (frame QuizRoomReveal): a 44 pt filled circle with a tick (brand) or a cross
 * (danger), then the headline in ink («أحسنت» or «أخطأت») and how many of the room got it. It stands above the question card. The right answer is
 * marked on its option by RoomQuestion; the credit and the next-question bar sit under the options.
 */
export function RevealPanel({
  verdict,
  headline,
  line,
  testID = 'reveal-panel',
}: {
  verdict: 'right' | 'wrong' | 'none';
  headline: string;
  /** «أصاب ٣ من ٥». */
  line: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const tint = verdict === 'wrong' ? colors.danger : colors.brand;
  return (
    <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }} testID={testID}>
      {verdict === 'none' ? null : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ alignItems: 'center', backgroundColor: tint, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 }}
          testID={`${testID}-mark`}
        >
          <Icon color={colors.onBrand} name={verdict === 'wrong' ? CROSS : CHECK} size={22} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText accessibilityRole="header" style={{ color: colors.ink, fontSize: 24, lineHeight: 35 }} variant="displaySm">
          {headline}
        </UiText>
        <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
          {line}
        </UiText>
      </View>
    </View>
  );
}
