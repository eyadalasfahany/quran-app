import { renderHook } from '@testing-library/react-native';

import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { useAvatarSize } from './useAvatarSize';

afterEach(() => {
  resetWindowSize();
});

async function sizeAt(width: number, height: number) {
  setWindowSize(width, height);
  const hook = await renderHook(() => useAvatarSize());
  return hook.result.current;
}

describe('useAvatarSize', () => {
  it.each([
    [390, 50],
    [600, 50],
    [350, 50],
  ])("is the frame's 50 pt in a window %i pt wide", async (width, size) => {
    expect(await sizeAt(width, 844)).toBe(size);
  });

  it.each([
    [349, 42],
    [320, 42],
  ])('is 42 pt in a window %i pt wide, under the 350 pt boundary', async (width, size) => {
    expect(await sizeAt(width, 844)).toBe(size);
  });

  it('follows the window width, not the height, when the window is turned', async () => {
    expect(await sizeAt(844, 390)).toBe(50);
  });
});
