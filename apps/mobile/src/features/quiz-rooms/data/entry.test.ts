import { previewEntry, previewForJoin, takePreview } from './entry';
import * as roomApi from './api';

jest.mock('./api', () => ({ previewRoom: jest.fn() }));

const kv = { getString: () => 'phone-1', set: () => undefined, remove: () => undefined };
const CHALLENGE = { kind: 'challenge' as const, room: null, challenge: {} as never };
const ROOM = { kind: 'room' as const, room: {} as never, challenge: null };

describe('previewEntry', () => {
  it('asks with this phone and says what a code leads to', async () => {
    jest.mocked(roomApi.previewRoom).mockResolvedValueOnce(CHALLENGE);
    await expect(previewEntry({ code: '123456' }, kv)).resolves.toBe(CHALLENGE);
    expect(roomApi.previewRoom).toHaveBeenCalledWith({ code: '123456' }, 'phone-1');
  });

  it('hands the answer to the next screen once, and only for the same key', async () => {
    jest.mocked(roomApi.previewRoom).mockResolvedValue(ROOM);
    await previewForJoin({ code: '123456' }, kv);
    expect(takePreview({ code: '654321' })).toBeNull();
    await previewForJoin({ code: '123456' }, kv);
    expect(takePreview({ code: '123456' })).toBe(ROOM);
    expect(takePreview({ code: '123456' })).toBeNull();
  });

  it('holds nothing for a screen that asks for itself, so trying again always asks the server', async () => {
    jest.mocked(roomApi.previewRoom).mockResolvedValue(ROOM);
    await previewEntry({ code: '123456' }, kv);
    expect(takePreview({ code: '123456' })).toBeNull();
  });
});
