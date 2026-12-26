import { DOUBLE_TAP_SCALE, doubleTapPage, FIT_VIEW, isZoomed, panPage, pinchPage, settlePage } from './zoom-values';

const frame = { height: 600, width: 400 };

describe('zoom-values', () => {
  it('treats the fitted picture as not zoomed', () => {
    expect(isZoomed(FIT_VIEW)).toBe(false);
    expect(isZoomed({ scale: 1.5, tx: 0, ty: 0 })).toBe(true);
  });

  it('keeps the point under the fingers while pinching', () => {
    const next = pinchPage(FIT_VIEW, 2, { x: 100, y: 150 }, frame);
    expect(next.scale).toBe(2);
    // The fingers' point (100, 150) stays at the same place on the picture: (100 - tx) / scale = 100 before.
    expect((100 - next.tx) / next.scale).toBeCloseTo(100);
    expect((150 - next.ty) / next.scale).toBeCloseTo(150);
  });

  it('keeps a pinch within 1x to 4x', () => {
    expect(pinchPage(FIT_VIEW, 0.5, { x: 0, y: 0 }, frame).scale).toBe(1);
    expect(pinchPage(FIT_VIEW, 10, { x: 0, y: 0 }, frame).scale).toBe(4);
  });

  it('never lets a pinch leave a gap at the edge of the frame', () => {
    const zoomed = pinchPage(FIT_VIEW, 3, { x: 0, y: 0 }, frame);
    expect(zoomed.tx).toBeLessThanOrEqual(0);
    expect(zoomed.ty).toBeLessThanOrEqual(0);
    expect(zoomed.tx).toBeGreaterThanOrEqual(frame.width - frame.width * zoomed.scale);
  });

  it('moves a zoomed picture by the drag, clamped to its edges', () => {
    const zoomed = { scale: 2, tx: -100, ty: -100 };
    expect(panPage(zoomed, { x: 30, y: -20 }, frame)).toEqual({ scale: 2, tx: -70, ty: -120 });
    expect(panPage(zoomed, { x: 5000, y: 5000 }, frame)).toEqual({ scale: 2, tx: 0, ty: 0 });
    expect(panPage(zoomed, { x: -5000, y: -5000 }, frame)).toEqual({ scale: 2, tx: -400, ty: -600 });
  });

  it('does not move a picture that is not zoomed', () => {
    expect(panPage(FIT_VIEW, { x: 40, y: 40 }, frame)).toEqual(FIT_VIEW);
  });

  it('zooms to 2.5x about a double tap, then back to the fitted picture', () => {
    const zoomed = doubleTapPage(FIT_VIEW, { x: 200, y: 300 }, frame);
    expect(zoomed.scale).toBe(DOUBLE_TAP_SCALE);
    expect((200 - zoomed.tx) / zoomed.scale).toBeCloseTo(200);
    expect(doubleTapPage(zoomed, { x: 10, y: 10 }, frame)).toEqual(FIT_VIEW);
  });

  it('settles a zoomed picture inside the frame, and a fitted one at rest', () => {
    expect(settlePage({ scale: 2, tx: 50, ty: 50 }, frame)).toEqual({ scale: 2, tx: 0, ty: 0 });
    expect(settlePage({ scale: 1, tx: 30, ty: 0 }, frame)).toEqual(FIT_VIEW);
  });
});

describe('a zoom too small to see', () => {
  it('settles back to fitted, so the pager is not left locked', () => {
    expect(settlePage({ scale: 1.05, tx: -4, ty: -4 }, { height: 500, width: 360 })).toEqual(FIT_VIEW);
  });

  it('keeps a zoom the reader can see', () => {
    expect(settlePage({ scale: 1.3, tx: -4, ty: -4 }, { height: 500, width: 360 }).scale).toBe(1.3);
  });
});
