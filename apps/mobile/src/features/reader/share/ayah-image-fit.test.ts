import {
  CARD_GAP,
  IMAGE_WIDTH,
  LOGO_CLEARANCE,
  LOGO_SIZE,
  MAX_IMAGE_HEIGHT,
  MIN_IMAGE_HEIGHT,
  QURAN_TEXT_SIZES,
  fitsImage,
  nextTextSize,
  toImagePx,
  toPoints,
} from './ayah-image-fit';

describe('ayah image fit', () => {
  it('keeps the image between 4:5 and 9:16 at 1080 wide', () => {
    expect(IMAGE_WIDTH).toBe(1080);
    expect(MIN_IMAGE_HEIGHT).toBe(1350);
    expect(MAX_IMAGE_HEIGHT).toBe(1920);
    expect(CARD_GAP).toBe(44);
  });

  it('clears the app logo: the icon height, so the ayat start below it', () => {
    expect(LOGO_SIZE).toBe(176);
    expect(LOGO_CLEARANCE).toBe(LOGO_SIZE);
  });

  describe('nextTextSize', () => {
    it('steps down through the text sizes', () => {
      expect(nextTextSize(QURAN_TEXT_SIZES[0])).toBe(58);
      expect(nextTextSize(58)).toBe(52);
      expect(nextTextSize(52)).toBe(46);
      expect(nextTextSize(46)).toBe(41);
      expect(nextTextSize(41)).toBe(36);
    });

    it('returns null at the smallest size', () => {
      expect(nextTextSize(36)).toBeNull();
    });

    it('steps from a size that is not in the list to the next one below it', () => {
      expect(nextTextSize(50)).toBe(46);
    });
  });

  describe('fitsImage', () => {
    it('accepts a card up to the tallest image', () => {
      expect(fitsImage(MAX_IMAGE_HEIGHT)).toBe(true);
      expect(fitsImage(MIN_IMAGE_HEIGHT)).toBe(true);
    });

    it('rejects a card taller than the tallest image', () => {
      expect(fitsImage(MAX_IMAGE_HEIGHT + 1)).toBe(false);
    });
  });

  describe('px and points', () => {
    it('converts image pixels to points', () => {
      expect(toPoints(1080, 360)).toBe(360);
      expect(toPoints(540, 360)).toBe(180);
    });

    it('converts points to image pixels', () => {
      expect(toImagePx(360, 360)).toBe(1080);
      expect(toImagePx(180, 360)).toBe(540);
    });

    it('round-trips a value', () => {
      expect(toImagePx(toPoints(96, 390), 390)).toBeCloseTo(96);
    });
  });
});
