import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { parseRoom } from '../data/parse';
import { roomWire } from '../data/__fixtures__/room-wire';
import { quizRoomHref } from '../routes';

import { ReturnToRoomSection } from './ReturnToRoomSection';

const mockRestore = jest.fn(() => Promise.resolve());
const mockLeave = jest.fn(() => Promise.resolve());
jest.mock('../data/instance', () => ({
  getRoomSession: () => ({ restore: mockRestore, leave: mockLeave }),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

function room(extra: Record<string, unknown> = {}) {
  const parsed = parseRoom(roomWire(extra));
  if (parsed === null) {
    throw new Error('the fixture room must parse');
  }
  return parsed;
}

beforeEach(() => {
  mockRestore.mockClear();
  mockLeave.mockClear();
  mockPush.mockClear();
});

describe('ReturnToRoomSection', () => {
  it('shows the room this phone still has a place in, and what it is doing now', async () => {
    await renderUi(<ReturnToRoomSection onLeft={() => undefined} room={room()} />);
    expect(screen.getByText('غرفة الهلال')).toBeTruthy();
    expect(screen.getByText('بانتظار البدء')).toBeTruthy();
    expect(screen.getByText('مكانك محفوظ')).toBeTruthy();
  });

  it('shows the question number while a game is being played', async () => {
    const playing = room({
      status: 'question',
      game: { number: 1, question_index: 1, question_count: 5, starts_at_ms: 1_000_000, closes_at_ms: 1_011_000, next_at_ms: null, question: { key: 'k', category_slug: 'c', category_name: 'ف', difficulty: 1, text: 'نص تجريبي ٢', options: [] }, answered_seats: [], reveal: null },
    });
    await renderUi(<ReturnToRoomSection onLeft={() => undefined} room={playing} />);
    expect(screen.getByText('يلعبون الآن · السؤال ٢ من ٥')).toBeTruthy();
  });

  it('returns to the room once, through the restore and the room route', async () => {
    await renderUi(<ReturnToRoomSection onLeft={() => undefined} room={room()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ارجع إلى الغرفة' }));
    expect(mockRestore).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(quizRoomHref.room);
  });

  it('asks before leaving, and leaves nothing when the person stays', async () => {
    const onLeft = jest.fn();
    await renderUi(<ReturnToRoomSection onLeft={onLeft} room={room()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'غادر الغرفة' }));
    expect(screen.getByText('غادر الغرفة؟')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ابقَ' }));
    expect(mockLeave).not.toHaveBeenCalled();
    expect(onLeft).not.toHaveBeenCalled();
  });

  it('leaves the room once the confirmation has hidden, and only then', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const onLeft = jest.fn();
    await renderUi(<ReturnToRoomSection onLeft={onLeft} room={room()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'غادر الغرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    await waitFor(() => expect(onLeft).toHaveBeenCalledTimes(1));
    expect(mockLeave).toHaveBeenCalledTimes(1);
  });

  it('reads the English words in LTR', async () => {
    await renderUi(<ReturnToRoomSection onLeft={() => undefined} room={room()} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Back to the room' })).toBeTruthy();
    expect(screen.getByText('Waiting to start')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'ReturnToRoomSection.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
