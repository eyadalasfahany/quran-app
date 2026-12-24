import { useStore } from 'zustand';

import type { RoomMember } from '../types';
import { getRoomSession } from '../instance';
import type { RoomSessionState } from '../room-session';

const NO_MEMBERS: RoomMember[] = [];

/** A slice of the room session. The component re-renders only when the slice changes. */
export function useRoom<T>(selector: (state: RoomSessionState) => T): T {
  return useStore(getRoomSession().store, selector);
}

export function useMembers(): RoomMember[] {
  return useRoom((state) => state.room?.members ?? NO_MEMBERS);
}

/** My member in the room, or null outside a room or before my seat is known. */
export function useMyMember(): RoomMember | null {
  return useRoom((state) => {
    const seat = state.me?.seat;
    return seat === undefined || state.room === null ? null : (state.room.members.find((member) => member.seat === seat) ?? null);
  });
}
