import { router } from 'expo-router';
import { useState } from 'react';

import { getRoomSession } from '../data/instance';
import type { ActionFailure, ActionResult } from '../data/room-session';
import { quizRoomHref } from '../routes';

/**
 * Going into a room, for the create and join screens: one request at a time, then the room's screen in place of this one. A
 * phone that is already in another room is asked first (`switchOpen`); «غادر وادخل» leaves that room and tries again.
 */
export function useRoomEntry(params?: { joined: string }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const [waiting, setWaiting] = useState<(() => Promise<ActionResult>) | null>(null);

  const enter = async (request: () => Promise<ActionResult>): Promise<void> => {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = await request();
    setBusy(false);
    if (result.ok) {
      router.replace(params === undefined ? quizRoomHref.room : { pathname: quizRoomHref.room, params });
    } else if (result.failure === 'already-in-room') {
      setWaiting(() => request);
    } else {
      setFailure(result.failure);
    }
  };

  return {
    busy,
    failure,
    setFailure,
    enter,
    switchOpen: waiting !== null,
    cancelSwitch: () => setWaiting(null),
    confirmSwitch: async () => {
      const request = waiting;
      setWaiting(null);
      if (request !== null) {
        await getRoomSession().leave();
        await enter(request);
      }
    },
  };
}
