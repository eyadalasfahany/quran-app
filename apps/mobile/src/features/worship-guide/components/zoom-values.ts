import { clampView, pinchView, type MapView, type Point, type Size } from '@/features/seerah/logic/zoom';

/**
 * The pure maths of a booklet page's zoom (ADR 0158). A page's view is its scale (1 = the picture fitted to the frame)
 * and the offset of its top-left corner in the frame. Clamping reuses the map's rules: a picture never leaves the frame,
 * and a smaller one sits centred. The frame is the picture's own box; both axes clamp to it. No React here.
 */
export const PAGE_ZOOM = { min: 1, max: 4 } as const;
/** The scale a double tap zooms to, and back to 1 from. */
export const DOUBLE_TAP_SCALE = 2.5;

const REST = 1.001;
/** A zoom that ends below this looks fitted, so it settles there: otherwise the pager would stay locked for no visible reason. */
export const SNAP_TO_FIT = 1.1;
export const FIT_VIEW: MapView = { scale: 1, tx: 0, ty: 0 };

/** Whether a view is zoomed in past the fitted picture. */
export function isZoomed(view: MapView): boolean {
  'worklet';
  return view.scale > REST;
}

/** One pinch step about the fingers, within 1× to 4×, clamped so the picture stays in the frame. */
export function pinchPage(view: MapView, scaleChange: number, focal: Point, frame: Size): MapView {
  'worklet';
  return clampView(pinchView(view, scaleChange, focal, PAGE_ZOOM), frame, frame);
}

/** One drag step while zoomed, clamped to the picture's edges. */
export function panPage(view: MapView, change: Point, frame: Size): MapView {
  'worklet';
  return clampView({ ...view, tx: view.tx + change.x, ty: view.ty + change.y }, frame, frame);
}

/** A double tap: from fitted, zoom to 2.5× about the tap; from zoomed, back to fitted. */
export function doubleTapPage(view: MapView, tap: Point, frame: Size): MapView {
  'worklet';
  if (isZoomed(view)) {
    return FIT_VIEW;
  }
  return clampView(pinchView(FIT_VIEW, DOUBLE_TAP_SCALE, tap, PAGE_ZOOM), frame, frame);
}

/** Where a view comes to rest when a gesture ends: fitted when it is barely zoomed, else clamped in the frame. */
export function settlePage(view: MapView, frame: Size): MapView {
  'worklet';
  return view.scale >= SNAP_TO_FIT ? clampView(view, frame, frame) : FIT_VIEW;
}
