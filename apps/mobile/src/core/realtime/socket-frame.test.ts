import { encodeFrame, INVALID_DATA, isInternalEvent, parseData, parseFrame } from './socket-frame';

describe('parseFrame', () => {
  it('parses the event, channel and a JSON string data', () => {
    const raw = JSON.stringify({ event: 'room.updated', channel: 'quiz-socket-test', data: '{"n":1}' });
    expect(parseFrame(raw)).toEqual({ event: 'room.updated', channel: 'quiz-socket-test', data: { n: 1 } });
  });

  it('keeps an object data as it is and leaves a missing data undefined', () => {
    expect(parseFrame(JSON.stringify({ event: 'a', data: { x: 1 } }))?.data).toEqual({ x: 1 });
    expect(parseFrame(JSON.stringify({ event: 'pusher:ping' }))?.data).toBeUndefined();
  });

  it('ignores a frame that is not text', () => {
    expect(parseFrame(new ArrayBuffer(2))).toBeNull();
    expect(parseFrame(42)).toBeNull();
    expect(parseFrame(undefined)).toBeNull();
  });

  it('ignores text that is not JSON', () => {
    expect(parseFrame('not json {')).toBeNull();
  });

  it('ignores JSON that is not an object, or has no event name', () => {
    expect(parseFrame('"text"')).toBeNull();
    expect(parseFrame('[1,2]')).toBeNull();
    expect(parseFrame('null')).toBeNull();
    expect(parseFrame(JSON.stringify({ channel: 'x' }))).toBeNull();
    expect(parseFrame(JSON.stringify({ event: 7 }))).toBeNull();
  });

  it('ignores a frame whose data string is not JSON', () => {
    expect(parseFrame(JSON.stringify({ event: 'a', data: '{broken' }))).toBeNull();
  });
});

describe('parseData', () => {
  it('returns the invalid marker for a data string that is not JSON', () => {
    expect(parseData('{broken')).toBe(INVALID_DATA);
  });
});

describe('isInternalEvent', () => {
  it('marks the pusher: and pusher_internal: protocol events', () => {
    expect(isInternalEvent('pusher:ping')).toBe(true);
    expect(isInternalEvent('pusher_internal:subscription_succeeded')).toBe(true);
    expect(isInternalEvent('room.updated')).toBe(false);
  });
});

describe('encodeFrame', () => {
  it('writes the event with its data, and without a data key when there is none', () => {
    expect(JSON.parse(encodeFrame('pusher:pong', {}))).toEqual({ event: 'pusher:pong', data: {} });
    expect(JSON.parse(encodeFrame('pusher:ping'))).toEqual({ event: 'pusher:ping' });
  });
});
