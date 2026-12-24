import * as roomApi from './api';
import type { RoomKey } from './api';
import { phoneIdFor, mmkvKeyValue, type KeyValue } from './local-store';
import type { RoomPreviewResult } from './types';

/** The last answer, for the next screen: the code box asks, and the join screen shows it without asking again. */
let last: { key: string; result: RoomPreviewResult } | null = null;

/**
 * What a code, a room id or an invite key leads to: a room, or a «تحدَّ صديقك» challenge (the same code box serves both, the
 * contract §6). Asked once before a join, so a challenge code opens the challenge and not the room.
 */
export function previewEntry(key: RoomKey, kv: KeyValue = mmkvKeyValue): Promise<RoomPreviewResult> {
  return roomApi.previewRoom(key, phoneIdFor(kv));
}

/** The same, for the code box: the answer is held for the join screen it opens. */
export async function previewForJoin(key: RoomKey, kv: KeyValue = mmkvKeyValue): Promise<RoomPreviewResult> {
  const result = await previewEntry(key, kv);
  last = { key: JSON.stringify(key), result };
  return result;
}

/** The answer already held for this key, once; null when there is none. */
export function takePreview(key: RoomKey): RoomPreviewResult | null {
  const held = last !== null && last.key === JSON.stringify(key) ? last.result : null;
  last = null;
  return held;
}
