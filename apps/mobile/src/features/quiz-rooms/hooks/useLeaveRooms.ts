import { router, useNavigation, type Href } from 'expo-router';
import { useCallback } from 'react';

import { quizRoomHref } from '../routes';

/**
 * Out of a room, past any create, find or join screen, to where the game was opened: the quiz home, «العب مع الآخرين» from the
 * menu, or the tab under them (Home's card, or a link). With nothing under it, the quiz home is opened.
 */
export function useLeaveRooms(): () => void {
  const navigation = useNavigation();
  return useCallback(() => {
    const names: string[] = navigation.getState()?.routes.map((route) => route.name) ?? [];
    if (names.includes('quiz/index')) {
      router.dismissTo('/quiz' as Href);
    } else if (names.includes('quiz/rooms/index')) {
      router.dismissTo(quizRoomHref.hub);
    } else if (names.length > 1) {
      router.dismissAll();
    } else {
      router.dismissTo('/quiz' as Href);
    }
  }, [navigation]);
}
