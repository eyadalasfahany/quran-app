import { useTranslation } from 'react-i18next';
import { useState } from 'react';

import { TabIntroSheet } from '@/features/onboarding/components/TabIntroSheet';
import type { IconName } from '@/shared/ui/Icon';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import type { V2Tone } from '@/shared/ui/v2-tone';

export type RoomHowToPart = 'create' | 'join' | 'play';

const ICON: IconName = { ios: 'questionmark', android: 'help' };
const PARTS: readonly RoomHowToPart[] = ['create', 'join', 'play'];

type Row = { icon: IconName; tone: V2Tone; title: string; line: string };

/**
 * «كيف نلعب؟»: the room's tutorial as the app's intro sheet, in three parts (frames QuizRoomHowTo, QuizRoomHowToJoin,
 * QuizRoomHowToPlay): creating a room, joining one, and playing. It opens from the quiz home, the create and join screens and
 * the lobby, and can be opened again any time. `initialPart` picks the part it opens on.
 */
export function RoomHowToSheet({
  visible,
  initialPart = 'create',
  onDismiss,
  onHidden,
  testID = 'room-how-to-sheet',
}: {
  visible: boolean;
  initialPart?: RoomHowToPart;
  onDismiss: () => void;
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const [part, setPart] = useState<RoomHowToPart>(initialPart);

  const rows: Record<RoomHowToPart, readonly Row[]> = {
    create: [
      { icon: { ios: 'slider.horizontal.3', android: 'tune' }, tone: 'gold', title: t('quizRooms.howTo.create.options.title'), line: t('quizRooms.howTo.create.options.line') },
      { icon: { ios: 'link', android: 'link' }, tone: 'green', title: t('quizRooms.howTo.create.share.title'), line: t('quizRooms.howTo.create.share.line') },
      { icon: { ios: 'checkmark', android: 'check' }, tone: 'blue', title: t('quizRooms.howTo.create.wait.title'), line: t('quizRooms.howTo.create.wait.line') },
      { icon: { ios: 'play', android: 'play_arrow' }, tone: 'rose', title: t('quizRooms.howTo.create.start.title'), line: t('quizRooms.howTo.create.start.line') },
    ],
    join: [
      { icon: { ios: 'link', android: 'link' }, tone: 'green', title: t('quizRooms.howTo.join.link.title'), line: t('quizRooms.howTo.join.link.line') },
      { icon: { ios: 'number', android: 'pin' }, tone: 'gold', title: t('quizRooms.howTo.join.code.title'), line: t('quizRooms.howTo.join.code.line') },
      { icon: { ios: 'globe', android: 'public' }, tone: 'blue', title: t('quizRooms.howTo.join.public.title'), line: t('quizRooms.howTo.join.public.line') },
      { icon: { ios: 'person.crop.circle', android: 'account_circle' }, tone: 'rose', title: t('quizRooms.howTo.join.icon.title'), line: t('quizRooms.howTo.join.icon.line') },
    ],
    play: [
      { icon: { ios: 'timer', android: 'timer' }, tone: 'gold', title: t('quizRooms.mode.timed'), line: t('quizRooms.howTo.play.timed') },
      { icon: { ios: 'bolt.fill', android: 'bolt' }, tone: 'rose', title: t('quizRooms.mode.fastest'), line: t('quizRooms.howTo.play.fastest') },
      { icon: { ios: 'person.3.fill', android: 'groups' }, tone: 'green', title: t('quizRooms.teams.two'), line: t('quizRooms.howTo.play.teams') },
      { icon: { ios: 'bookmark.fill', android: 'bookmark' }, tone: 'blue', title: t('quizRooms.howTo.play.kept.title'), line: t('quizRooms.howTo.play.kept.line') },
    ],
  };

  return (
    <TabIntroSheet
      icon={ICON}
      okLabel={t('quizRooms.howTo.ok')}
      onDismiss={onDismiss}
      onHidden={onHidden}
      rows={rows[part]}
      slot={
        <SegmentedControl
          label={t('quizRooms.howTo.title')}
          onChange={setPart}
          options={PARTS.map((key) => ({ key, label: t(`quizRooms.howTo.part.${key}`) }))}
          testID={`${testID}-parts`}
          value={part}
        />
      }
      testID={testID}
      title={t('quizRooms.howTo.title')}
      visible={visible}
    />
  );
}
