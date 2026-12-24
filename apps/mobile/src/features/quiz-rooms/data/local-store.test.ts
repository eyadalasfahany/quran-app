import { clearPlace, phoneIdFor, readPlace, rememberedIdentity, rememberIdentity, writePlace, type KeyValue } from './local-store';
import { storageKeys } from '@/core/storage/mmkv';

function memoryKv(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getString: (k) => map.get(k), set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

describe('local room store', () => {
  it('makes the phone id once and keeps it', () => {
    const kv = memoryKv();
    const makeId = jest.fn(() => 'phone-fixture-3');

    expect(phoneIdFor(kv, makeId)).toBe('phone-fixture-3');
    expect(phoneIdFor(kv, makeId)).toBe('phone-fixture-3');
    expect(makeId).toHaveBeenCalledTimes(1);
  });

  it('remembers the icon and name, and forgets a null name', () => {
    const kv = memoryKv();
    rememberIdentity(kv, { icon: 'palm', name: 'FIXTURE name' });
    expect(rememberedIdentity(kv)).toEqual({ icon: 'palm', name: 'FIXTURE name' });

    rememberIdentity(kv, { icon: 'wave', name: null });
    expect(rememberedIdentity(kv)).toEqual({ icon: 'wave', name: null });
    expect(kv.map.has(storageKeys.quizRooms.lastName)).toBe(false);
  });

  it('ignores a stored icon that is not one of the ten', () => {
    const kv = memoryKv();
    kv.set(storageKeys.quizRooms.lastIcon, 'dragon');
    expect(rememberedIdentity(kv).icon).toBeNull();
  });

  it('reads a place back and refuses a broken one', () => {
    const kv = memoryKv();
    writePlace(kv, { roomId: 'room-1', token: 't', phoneId: 'p', seat: 2, channel: null, socketKey: 'k' });
    expect(readPlace(kv)).toEqual({ roomId: 'room-1', token: 't', phoneId: 'p', seat: 2, channel: null, socketKey: 'k' });

    kv.set(storageKeys.quizRooms.session, '{"roomId": 3}');
    expect(readPlace(kv)).toBeNull();
    kv.set(storageKeys.quizRooms.session, 'not json');
    expect(readPlace(kv)).toBeNull();

    clearPlace(kv);
    expect(readPlace(kv)).toBeNull();
  });
});
