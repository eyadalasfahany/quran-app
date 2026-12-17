import type { CanvasRef } from '@shopify/react-native-skia';
import { duration } from '@quran/design-tokens';
import { useCallback, useEffect, useRef } from 'react';

/**
 * Asks Skia canvases to draw again on the next frame and once more after a page turn or scroll has settled, every time
 * `content` changes. A canvas mounted inside an animating or recycled view can keep its first, empty frame until
 * something else on screen redraws it: Focus showed the space but no ayah, Android Reading showed its text only after a
 * scroll, and Mushaf pages stayed blank until the reader bars opened. `canvasRef(index)` is the ref for one canvas.
 */
export function useCanvasRedraw(content: unknown): (index: number) => (canvas: CanvasRef | null) => void {
  const canvases = useRef(new Map<number, CanvasRef>());
  const refs = useRef(new Map<number, (canvas: CanvasRef | null) => void>());

  const canvasRef = useCallback((index: number) => {
    let ref = refs.current.get(index);
    if (ref === undefined) {
      ref = (canvas: CanvasRef | null) => {
        if (canvas === null) {
          canvases.current.delete(index);
        } else {
          canvases.current.set(index, canvas);
        }
      };
      refs.current.set(index, ref);
    }
    return ref;
  }, []);

  useEffect(() => {
    const redraw = () => {
      for (const canvas of canvases.current.values()) {
        canvas.redraw();
      }
    };
    const frame = requestAnimationFrame(redraw);
    const settled = setTimeout(redraw, duration.slow + duration.standard);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settled);
    };
  }, [content]);

  return canvasRef;
}
