import { renderHook } from '@testing-library/react-native';

import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { useRoomLayout } from './useRoomLayout';

afterEach(() => {
  resetWindowSize();
});

async function layoutAt(width: number, height: number) {
  setWindowSize(width, height);
  const hook = await renderHook(() => useRoomLayout());
  return hook.result.current;
}

describe('useRoomLayout', () => {
  it('draws a question on the phone layout in a portrait phone', async () => {
    expect((await layoutAt(390, 844)).layout).toBe('phone');
  });

  it('draws it in landscape for a short window, a landscape phone', async () => {
    expect((await layoutAt(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height)).layout).toBe('landscape');
  });

  it('draws it in the expanded layout for a wide, tall window', async () => {
    expect((await layoutAt(1024, 1366)).layout).toBe('expanded');
  });

  it('is landscape, not expanded, for a short window even when it is wide', async () => {
    expect((await layoutAt(1024, 390)).layout).toBe('landscape');
  });

  it('gives the text scale of the device, as a number', async () => {
    expect((await layoutAt(390, 844)).fontScale).toBe(1);
  });
});
