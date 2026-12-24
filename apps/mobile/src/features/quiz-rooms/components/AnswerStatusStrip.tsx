import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

import { MemberAvatar } from './MemberAvatar';
import type { RoomAnswerMarkView } from './types';

const AVATAR = 36;
const CHECK = { ios: 'checkmark', android: 'check' } as const;
const CROSS = { ios: 'xmark', android: 'close' } as const;

/**
 * Who has answered (frame QuizRoomQuestion): every member of the room in seat order from the reading start, each icon ticked
 * (at its far side) once they have answered, then the count «أجاب ٢ من ٥» after them. After the reveal a correct answer keeps
 * the tick and a wrong one is crossed. The chosen position is never shown here. The strip is one element for a screen reader:
 * `countLabel` says the count.
 */
export function AnswerStatusStrip({
  members,
  countLabel,
  revealed = false,
  testID = 'answer-status-strip',
}: {
  members: readonly RoomAnswerMarkView[];
  countLabel: string;
  revealed?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const ordered = [...members].sort((a, b) => a.seat - b.seat);

  return (
    <View accessibilityLabel={countLabel} accessible style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} testID={testID}>
      {/* Ten members are wider than a phone: the icons go on to a second line. */}
      <View style={{ flexDirection: 'row', flexShrink: 1, flexWrap: 'wrap', gap: 8 }}>
        {ordered.map((member) => {
          const wrong = revealed && member.correct === false;
          return (
            <View key={member.seat} style={{ height: AVATAR, width: AVATAR }}>
              <MemberAvatar icon={member.icon} size={AVATAR} testID={`${testID}-${member.seat}`} />
              {member.answered ? (
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: wrong ? colors.danger : colors.brand,
                    borderRadius: 8,
                    bottom: -2,
                    end: -2,
                    height: 16,
                    justifyContent: 'center',
                    position: 'absolute',
                    width: 16,
                  }}
                >
                  <Icon color={colors.onBrand} name={wrong ? CROSS : CHECK} size={10} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
        {countLabel}
      </UiText>
    </View>
  );
}
