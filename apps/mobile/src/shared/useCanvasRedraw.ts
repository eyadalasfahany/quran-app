import { duration } from '@quran/design-tokens';
import { useEffect, useState } from 'react';

/**
 * A pass number for Skia canvases: it changes on the next frame and once more after a page turn or scroll has settled,
 * every time `content` changes. Use it as the `key` of the canvas's top group, so each pass gives the canvas new
 * children and react-native-skia records and sends its picture to the native view again (Canvas.tsx: root.render in a
 * layout effect on `children`). A canvas mounted inside an animating or recycled view could keep showing nothing until
 * an unrelated change re-sent it: Focus showed the space but no ayah, Android Reading showed its text only after a
 * scroll, and Mushaf pages stayed blank until a tap (whose ayah wash changes the children). CanvasRef.redraw() alone
 * only repaints what the native view already holds, and a bare re-render is not enough either: the React Compiler
 * reuses the cached canvas element unless one of its inputs, such as this key, changes.
 */
export function useCanvasRedraw(content: unknown): number {
  const [pass, setPass] = useState(0);

  useEffect(() => {
    const resend = () => setPass((value) => value + 1);
    const frame = requestAnimationFrame(resend);
    const settled = setTimeout(resend, duration.slow + duration.standard);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settled);
    };
  }, [content]);

  return pass;
}
