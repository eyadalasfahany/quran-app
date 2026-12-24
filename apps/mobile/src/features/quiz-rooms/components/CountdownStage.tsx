import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { CountdownNumber } from './CountdownNumber';
import { useAvatarSize } from '../hooks/useAvatarSize';
import { MemberAvatar } from './MemberAvatar';
import { RoomPage } from './RoomPage';
import { RoomScene } from './RoomScene';
import type { RoomIconName } from './types';

/** «استعدوا» and ٣، ٢، ١ before the first question, with who is playing and the game's options (frame QuizRoomCountdown). */
export function CountdownStage({
  seconds,
  eyebrow,
  summary,
  icons,
  closeLabel,
  onClose,
  overlay,
  testID = 'countdown-stage',
}: {
  seconds: number;
  eyebrow: string;
  summary: string;
  icons: readonly RoomIconName[];
  closeLabel: string;
  onClose: () => void;
  overlay?: ReactNode;
  testID?: string;
}) {
  const size = useAvatarSize();
  const { colors } = useTheme();
  return (
    <RoomPage
      overlay={overlay}
      scene={
        <RoomScene
          closeLabel={closeLabel}
          eyebrow={eyebrow}
          eyebrowSize={15}
          gap={0}
          onClose={onClose}
          testID={`${testID}-scene`}
          title={<CountdownNumber value={Math.max(1, Math.min(3, seconds))} />}
          top={170}
        />
      }
      testID={testID}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingTop: 28 }}>
        {icons.map((icon) => (
          <MemberAvatar icon={icon} key={icon} size={size} />
        ))}
      </View>
      <UiText align="center" style={{ color: colors.inkMuted, fontSize: 15, paddingTop: 8 }} variant="body">
        {summary}
      </UiText>
    </RoomPage>
  );
}
