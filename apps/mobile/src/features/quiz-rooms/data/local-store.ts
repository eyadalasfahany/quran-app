import { randomUUID } from 'expo-crypto';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { isRoomIcon } from './types';
import type { RoomIcon } from './types';

/** The part of MMKV the room code uses. Tests pass a fake. */
export type KeyValue = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
};

export const mmkvKeyValue: KeyValue = storage;

/** The place the phone keeps in a room: enough to come back to the same seat after the app was closed. */
export type RoomPlace = {
  roomId: string;
  token: string;
  phoneId: string;
  seat: number;
  channel: string | null;
  /** The socket server's public key, as the API gave it. */
  socketKey: string;
};

export type Identity = {
  icon: RoomIcon | null;
  name: string | null;
};

/** The random id of this phone for rooms. Made once, kept until «مسح البيانات». */
export function phoneIdFor(kv: KeyValue, makeId: () => string = randomUUID): string {
  const existing = kv.getString(storageKeys.quizRooms.phoneId);
  if (existing !== undefined && existing.length > 0) {
    return existing;
  }
  const created = makeId();
  kv.set(storageKeys.quizRooms.phoneId, created);
  return created;
}

export function rememberedIdentity(kv: KeyValue): Identity {
  const icon = kv.getString(storageKeys.quizRooms.lastIcon);
  const name = kv.getString(storageKeys.quizRooms.lastName);
  return {
    icon: icon !== undefined && isRoomIcon(icon) ? icon : null,
    name: name !== undefined && name.length > 0 ? name : null,
  };
}

/** Keeps the icon and name for next time. A null name is forgotten, so the icon's name shows again. */
export function rememberIdentity(kv: KeyValue, identity: Identity): void {
  if (identity.icon !== null) {
    kv.set(storageKeys.quizRooms.lastIcon, identity.icon);
  }
  if (identity.name === null) {
    kv.remove(storageKeys.quizRooms.lastName);
  } else {
    kv.set(storageKeys.quizRooms.lastName, identity.name);
  }
}

export function readPlace(kv: KeyValue, key: string = storageKeys.quizRooms.session): RoomPlace | null {
  const raw = kv.getString(key);
  if (raw === undefined) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const { roomId, token, phoneId, seat, channel, socketKey } = value as Record<string, unknown>;
    if (typeof roomId !== 'string' || typeof token !== 'string' || typeof phoneId !== 'string' || typeof seat !== 'number' || typeof socketKey !== 'string') {
      return null;
    }
    return { roomId, token, phoneId, seat, channel: typeof channel === 'string' ? channel : null, socketKey };
  } catch {
    return null;
  }
}

export function writePlace(kv: KeyValue, place: RoomPlace, key: string = storageKeys.quizRooms.session): void {
  kv.set(key, JSON.stringify(place));
}

export function clearPlace(kv: KeyValue, key: string = storageKeys.quizRooms.session): void {
  kv.remove(key);
}
