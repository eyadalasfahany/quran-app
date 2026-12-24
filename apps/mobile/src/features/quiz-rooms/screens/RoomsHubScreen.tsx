import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl } from 'react-native';

import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';

import { PlayTogetherSection } from '../components/PlayTogetherSection';
import { PublicRooms } from '../components/PublicRooms';
import { ReturnToRoomSection } from '../components/ReturnToRoomSection';
import { RoomHowToSheet } from '../components/RoomHowToSheet';
import { RoomPage } from '../components/RoomPage';
import { RoomTopBar } from '../components/RoomTopBar';
import { usePublicRooms } from '../data/hooks/usePublicRooms';
import { useSavedRoom } from '../hooks/useSavedRoom';

/**
 * «العب مع الآخرين», opened from the menu (frame QuizRoomsHub): the way back to a kept room when there is one, or the card
 * that creates, joins and challenges; then the public rooms that can be joined now.
 */
export function RoomsHubScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const list = usePublicRooms(useIsFocused());
  const saved = useSavedRoom();
  const [howTo, setHowTo] = useState(false);
  const openHowTo = () => setHowTo(true);

  return (
    <RoomPage
      header={<RoomTopBar onBack={() => goBackOr(MENU_TAB)} onHelp={openHowTo} testID="rooms-hub-bar" title={t('quizRooms.home.title')} />}
      overlay={<RoomHowToSheet initialPart="create" onDismiss={() => setHowTo(false)} testID="rooms-hub-how-to" visible={howTo} />}
      refreshControl={<RefreshControl onRefresh={list.refresh} refreshing={false} tintColor={colors.brand} />}
      testID="rooms-hub"
    >
      {saved.room === null ? <PlayTogetherSection onHowTo={openHowTo} testID="rooms-hub-together" /> : <ReturnToRoomSection onLeft={saved.forget} room={saved.room} testID="rooms-hub-return" />}
      <PublicRooms list={list} testID="rooms-hub" />
    </RoomPage>
  );
}
