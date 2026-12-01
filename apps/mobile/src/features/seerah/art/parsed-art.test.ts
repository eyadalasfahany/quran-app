import { parse } from 'react-native-svg';

import { artFrame, parsedArt } from './parsed-art';
import { seerahArtFor } from './seerah-art';

jest.mock('react-native-svg', () => {
  const actual = jest.requireActual<typeof import('react-native-svg')>('react-native-svg');
  return { ...actual, parse: jest.fn(actual.parse) };
});

describe('parsedArt', () => {
  it('parses a level art once and returns the same tree after that', () => {
    const xml = seerahArtFor('madinah', 'dark') ?? '';
    const first = parsedArt(xml);
    const second = parsedArt(xml);
    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(jest.mocked(parse)).toHaveBeenCalledTimes(1);
  });
});

describe('artFrame', () => {
  it('reads the art\'s viewBox as x, y, width, height, negative origin included', () => {
    expect(artFrame('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-141 -152.5 2904 2629" width="2904"><rect/></svg>')).toEqual({
      height: 2629,
      width: 2904,
      x: -141,
      y: -152.5,
    });
  });

  it('frames every bundled art, the region past its place coordinates on every side', () => {
    for (const level of ['region', 'makkah', 'madinah']) {
      const light = artFrame(seerahArtFor(level, 'light') ?? '');
      expect(light.width).toBeGreaterThan(0);
      expect(artFrame(seerahArtFor(level, 'dark') ?? '')).toEqual(light);
    }
    const region = artFrame(seerahArtFor('region', 'light') ?? '');
    expect(region.x).toBeLessThan(0);
    expect(region.y).toBeLessThan(0);
  });

  it('throws on an art with no usable viewBox', () => {
    expect(() => artFrame('<svg width="10" height="10"></svg>')).toThrow('viewBox');
    expect(() => artFrame('<svg viewBox="0 0 0 10"></svg>')).toThrow('viewBox');
  });
});
