import { storage, storageKeys } from '@/core/storage/mmkv';

import * as api from './api';
import { RoomError, isRoomErrorCode } from './room-error';
import { joinedWire, OPTIONS_WIRE, roomWire, viewWire } from './__fixtures__/room-wire';
import { parseOptions } from './parse';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.1' } } }));

const OPTIONS = parseOptions(OPTIONS_WIRE) as NonNullable<ReturnType<typeof parseOptions>>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('room API', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';
    storage.set(storageKeys.locale, 'en');
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.restoreAllMocks();
  });

  it('sends the member token in its header, never in the URL', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(json(viewWire(roomWire())));

    await api.getRoom('room-1', 'FIXTURE-token-1');

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/api/v1/quiz/rooms/room-1');
    expect((init.headers as Record<string, string>)['Quiz-Member-Token']).toBe('FIXTURE-token-1');
    expect(url).not.toContain('FIXTURE-token-1');
  });

  it('creates a room with the snake_case body and reads the token back', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(json(joinedWire(roomWire()), 201));

    const joined = await api.createRoom({ visibility: 'private', options: OPTIONS, phoneId: 'phone-fixture-1' });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ visibility: 'private', phone_id: 'phone-fixture-1', options: { question_count: 5 } });
    expect(joined.token).toBe('FIXTURE-token-1');
  });

  it('maps a problem code to its RoomError', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ code: 'quiz_room_full' }, 409));

    await expect(api.joinRoom({ code: '123456' }, { phoneId: 'p' })).rejects.toMatchObject({ failure: 'quiz_room_full' });
  });

  it('maps an unknown problem code to unknown', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ code: 'something_new' }, 500));

    await expect(api.getRoom('room-1', 't')).rejects.toMatchObject({ failure: 'unknown' });
  });

  it('maps a server that cannot be reached to offline', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    await expect(api.getRoom('room-1', 't')).rejects.toMatchObject({ failure: 'offline' });
  });

  it('maps a body that does not match the contract to unknown', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ room: 'nope' }));

    await expect(api.getRoom('room-1', 't')).rejects.toBeInstanceOf(RoomError);
    await expect(api.getRoom('room-1', 't')).rejects.toMatchObject({ failure: 'unknown' });
  });

  it('reads the answer and its correctness', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ accepted: true, position: 1, correct: true }));

    await expect(api.answerRoom('room-1', 't', { gameNumber: 1, questionIndex: 0, position: 1 })).resolves.toEqual({
      accepted: true,
      position: 1,
      correct: true,
    });
  });

  it('a missing correct in an answer is null (timed mode)', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ accepted: true, position: 1 }));

    await expect(api.answerRoom('room-1', 't', { gameNumber: 1, questionIndex: 0, position: 1 })).resolves.toMatchObject({ correct: null });
  });

  it('leave and close accept a 204 and report a failure', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(json({ code: 'quiz_room_host_only' }, 403));

    await expect(api.leaveRoom('room-1', 't')).resolves.toBeUndefined();
    await expect(api.closeRoom('room-1', 't')).rejects.toMatchObject({ failure: 'quiz_room_host_only' });
  });

  it('lists the public rooms from the data array', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ data: [] }));

    await expect(api.listPublicRooms()).resolves.toEqual([]);
  });

  it('signs a channel and keeps the channel data as received', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(json({ auth: 'FIXTURE-auth', channel_data: '{"user_id":"1"}' }));

    const signed = await api.socketAuth('room-1', 't', { socketId: 'sock-1', channelName: 'presence-quiz-room.room-1.1' });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ socket_id: 'sock-1', channel_name: 'presence-quiz-room.room-1.1' });
    expect(signed).toEqual({ auth: 'FIXTURE-auth', channelData: '{"user_id":"1"}' });
  });

  it('recognises only the contract codes', () => {
    expect(isRoomErrorCode('quiz_room_removed')).toBe(true);
    expect(isRoomErrorCode('quiz_unknown')).toBe(false);
  });
});
