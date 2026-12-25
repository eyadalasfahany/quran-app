import {
  CARD_GAP,
  DEFAULT_SHARE_SHAPE,
  SHARE_SHAPES,
  SHARE_SHAPE_SPECS,
  fitsImage,
  nextTextSize,
  toImagePx,
  toPoints,
} from './ayah-image-fit';

describe('ayah image fit', () => {
  it('offers exactly 9:16 and 16:9, and opens on 9:16', () => {
    expect(SHARE_SHAPES).toEqual(['portrait', 'landscape']);
    expect(DEFAULT_SHARE_SHAPE).toBe('portrait');
    expect(SHARE_SHAPE_SPECS.portrait).toMatchObject({ width: 1080, height: 1920 });
    expect(SHARE_SHAPE_SPECS.landscape).toMatchObject({ width: 1920, height: 1080 });
    expect(CARD_GAP).toBe(44);
  });

  describe.each(SHARE_SHAPES)('nextTextSize, %s', (shape) => {
    const sizes = SHARE_SHAPE_SPECS[shape].textSizes;

    it('steps down through every text size, then returns null', () => {
      const seen = [sizes[0]!];
      for (let next = nextTextSize(sizes[0]!, shape); next !== null; next = nextTextSize(next, shape)) {
        seen.push(next);
      }
      expect(seen).toEqual(sizes);
      expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    });
  });

  it('steps from a size that is not in the list to the next one below it', () => {
    expect(nextTextSize(50, 'portrait')).toBe(46);
  });

  describe.each(SHARE_SHAPES)('fitsImage, %s', (shape) => {
    const { height } = SHARE_SHAPE_SPECS[shape];

    it('accepts a card at the image height, and one that pixel rounding made a little taller', () => {
      expect(fitsImage(height, shape)).toBe(true);
      expect(fitsImage(height + 1.2, shape)).toBe(true);
    });

    it('rejects a card taller than the image', () => {
      expect(fitsImage(height + 3, shape)).toBe(false);
    });

    // An empty card is exactly the image's height, laid out in points: it must fit on every screen density.
    it.each([1.5, 2, 2.625, 2.75, 3, 3.5])('fits a card laid out at the image height on a %s× screen', (ratio) => {
      const { width } = SHARE_SHAPE_SPECS[shape];
      const layoutWidth = width / ratio;
      const laidOut = Math.fround(Math.ceil(toPoints(height, layoutWidth, shape) * ratio) / ratio);
      expect(fitsImage(toImagePx(laidOut, layoutWidth, shape), shape)).toBe(true);
    });
  });

  describe('px and points', () => {
    it("converts with the shape's own width", () => {
      expect(toPoints(1080, 360, 'portrait')).toBe(360);
      expect(toPoints(1920, 360, 'landscape')).toBe(360);
      expect(toImagePx(180, 360, 'portrait')).toBe(540);
      expect(toImagePx(180, 360, 'landscape')).toBe(960);
    });

    it('round-trips a value', () => {
      expect(toImagePx(toPoints(96, 390, 'landscape'), 390, 'landscape')).toBeCloseTo(96);
    });
  });
});
