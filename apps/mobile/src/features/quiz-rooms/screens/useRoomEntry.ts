import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { getRoomSession } from '../data/instance';
import type { ActionFailure, ActionResult } from '../data/room-session';
import { quizRoomHref } from '../routes';

/**
 * Going into a room, for the create and join screens: one request at a time, then the room's screen in place of this one. A
 * phone that is already in another room is asked first (`switchDialog`); «غادر وادخل» leaves that room and tries again. Both of
 * its answers act once the dialog has gone, because a screen must never be left under one. `onStay` runs after «ابقَ».
 */
export function useRoomEntry({ params, onStay }: { params?: { joined: string }; onStay?: () => void } = {}) {
  const [busy, setBusy] = useState(false);
  const focused = useIsFocused();
  /** False once the person has left this screen: a late reply must not move them (the quiz home offers the way back). */
  const here = useRef(true);
  useEffect(() => {
    here.current = focused;
    return () => {
      here.current = false;
    };
  }, [focused]);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const [switchOpen, setSwitchOpen] = useState(false);
  const waiting = useRef<(() => Promise<ActionResult>) | null>(null);
  const choice = useRef<'stay' | 'switch' | null>(null);

  const enter = async (request: () => Promise<ActionResult>): Promise<void> => {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = await request();
    setBusy(false);
    if (!here.current) {
      return;
    }
    if (result.ok) {
      // A room screen already open under this one is gone back to; two of them are never stacked.
      router.dismissTo(params === undefined ? quizRoomHref.room : { pathname: quizRoomHref.room, params });
    } else if (result.failure === 'already-in-room') {
      waiting.current = request;
      setSwitchOpen(true);
    } else {
      setFailure(result.failure);
    }
  };

  return {
    busy,
    failure,
    setFailure,
    enter,
    switchDialog: {
      visible: switchOpen,
      onCancel: () => {
        choice.current = 'stay';
        setSwitchOpen(false);
      },
      onConfirm: () => {
        choice.current = 'switch';
        setSwitchOpen(false);
      },
      onHidden: () => {
        const chosen = choice.current;
        const request = waiting.current;
        choice.current = null;
        waiting.current = null;
        if (chosen === 'stay') {
          onStay?.();
        } else if (chosen === 'switch' && request !== null) {
          void getRoomSession()
            .leave()
            .then(() => enter(request));
        }
      },
    },
  };
}
