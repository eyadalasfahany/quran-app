// A recording stand-in for @shopify/react-native-skia (Jest only). Skia's native module cannot run in Jest. The mock
// logs every Skia call and every drawing component in render order, so tests can assert what was drawn and in what
// order. Components render their children inside a View, so the React tree still follows the JSX.
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { View, type ViewStyle } from 'react-native';

export type SkiaCall = { op: string; [key: string]: unknown };

export const skiaCalls: SkiaCall[] = [];

export function resetSkiaCalls(): void {
  skiaCalls.length = 0;
}

let nextId = 1;

type FakePath = { kind: 'path'; id: number; d?: string; fill?: number };
type FakeMatrix = { values: readonly number[] };
type FakePicture = { kind: 'picture'; id: number; color: string };

const FillType = { EvenOdd: 1, Winding: 0 } as const;
const TextAlign = { Left: 0, Right: 1, Center: 2, Justify: 3, Start: 4, End: 5 } as const;
const TextDirection = { RTL: 0, LTR: 1 } as const;

function pathBuilder() {
  const builder = {
    moveTo(x: number, y: number) {
      skiaCalls.push({ op: 'moveTo', x, y });
      return builder;
    },
    lineTo(x: number, y: number) {
      skiaCalls.push({ op: 'lineTo', x, y });
      return builder;
    },
    quadTo(...args: number[]) {
      skiaCalls.push({ args, op: 'quadTo' });
      return builder;
    },
    cubicTo(...args: number[]) {
      skiaCalls.push({ args, op: 'cubicTo' });
      return builder;
    },
    addPoly(points: readonly { x: number; y: number }[], close: boolean) {
      skiaCalls.push({ close, op: 'addPoly', points: points.length });
      return builder;
    },
    rMoveTo(x: number, y: number) {
      skiaCalls.push({ op: 'rMoveTo', x, y });
      return builder;
    },
    rLineTo(x: number, y: number) {
      skiaCalls.push({ op: 'rLineTo', x, y });
      return builder;
    },
    rQuadTo(...args: number[]) {
      skiaCalls.push({ args, op: 'rQuadTo' });
      return builder;
    },
    rCubicTo(...args: number[]) {
      skiaCalls.push({ args, op: 'rCubicTo' });
      return builder;
    },
    close() {
      skiaCalls.push({ op: 'close' });
      return builder;
    },
    addPath(path: FakePath, matrix?: FakeMatrix) {
      skiaCalls.push({ matrix: matrix?.values, op: 'addPath', path: path.id });
      return builder;
    },
    build(): FakePath {
      const built: FakePath = { id: nextId++, kind: 'path' };
      skiaCalls.push({ op: 'build', path: built.id });
      return built;
    },
    setFillType(fill: number) {
      skiaCalls.push({ fill, op: 'setFillType' });
      return builder;
    },
  };
  return builder;
}

// A fake paragraph: each line holds 20 characters, 10 wide, 26 high, so tests can check the boxes and the line metrics.
const LINE_CHARS = 20;
const LINE_HEIGHT = 26;
const GLYPH_WIDTH = 10;

function fakeParagraph(text: string) {
  const count = Math.max(1, Math.ceil(text.length / LINE_CHARS));
  const lines = Array.from({ length: count }, (_, index) => {
    const start = index * LINE_CHARS;
    return { end: Math.min(text.length, start + LINE_CHARS), index, start };
  });
  return {
    dispose: () => undefined,
    getHeight: () => count * LINE_HEIGHT,
    getLineMetrics: () =>
      lines.map((line) => ({
        ascent: 20,
        baseline: line.index * LINE_HEIGHT + 20,
        descent: 6,
        endExcludingWhitespaces: line.end,
        endIncludingNewline: line.end,
        endIndex: line.end,
        height: LINE_HEIGHT,
        isHardBreak: false,
        left: 0,
        lineNumber: line.index,
        startIndex: line.start,
        width: (line.end - line.start) * GLYPH_WIDTH,
      })),
    getRectsForRange: (start: number, end: number) =>
      lines.flatMap((line) => {
        const from = Math.max(start, line.start);
        const to = Math.min(end, line.end);
        return to > from
          ? [{ height: LINE_HEIGHT, width: (to - from) * GLYPH_WIDTH, x: (from - line.start) * GLYPH_WIDTH, y: line.index * LINE_HEIGHT }]
          : [];
      }),
    layout: (width: number) => {
      skiaCalls.push({ op: 'layout', width });
    },
  };
}

function paragraphBuilder(style: unknown) {
  const text: string[] = [];
  const stack: Record<string, unknown>[] = [];
  const builder = {
    addText(value: string) {
      skiaCalls.push({ op: 'addText', color: stack.at(-1)?.color ?? null, background: stack.at(-1)?.backgroundColor ?? null, text: value });
      text.push(value);
      return builder;
    },
    build() {
      skiaCalls.push({ op: 'buildParagraph', style: JSON.stringify(style) });
      return fakeParagraph(text.join(''));
    },
    pop() {
      stack.pop();
      return builder;
    },
    pushStyle(textStyle: Record<string, unknown>) {
      stack.push(textStyle);
      skiaCalls.push({ op: 'pushStyle', style: textStyle });
      return builder;
    },
  };
  return builder;
}

const Skia = {
  Color: (color: string) => color,
  // Jest has no font files to read: the load rejects, so a coloured ayah takes the plain path unless a test supplies one.
  Data: {
    fromURI: (uri: string) => {
      skiaCalls.push({ op: 'fromURI', uri });
      return Promise.reject(new Error('No font files in Jest'));
    },
  },
  ParagraphBuilder: {
    Make: (style?: unknown) => paragraphBuilder(style),
  },
  Typeface: {
    MakeFreeTypeFaceFromData: (data: unknown) => ({ data, kind: 'typeface' }),
  },
  TypefaceFontProvider: {
    Make: () => ({
      registerFont(_typeface: unknown, family: string) {
        skiaCalls.push({ family, op: 'registerFont' });
      },
    }),
  },
  Matrix: (values: readonly number[] = []): FakeMatrix => ({ values }),
  Paint: () => {
    const paint = {
      color: '',
      setAntiAlias: () => undefined,
      setColor(color: string) {
        paint.color = color;
      },
    };
    return paint;
  },
  Path: {
    MakeFromSVGString: (d: string): FakePath | null => {
      if (d.includes('UNREADABLE')) {
        return null;
      }
      skiaCalls.push({ d, op: 'fromSvg' });
      return { d, id: nextId++, kind: 'path' };
    },
  },
  PathBuilder: {
    Make: () => {
      skiaCalls.push({ op: 'pathBuilder' });
      return pathBuilder();
    },
  },
  PictureRecorder: () => {
    let color = '';
    let path: FakePath | null = null;
    return {
      beginRecording: (rect: unknown) => {
        skiaCalls.push({ op: 'beginRecording', rect });
        return {
          save: () => skiaCalls.push({ op: 'save' }),
          concat(matrix: FakeMatrix) {
            skiaCalls.push({ matrix: matrix.values, op: 'concat' });
          },
          restore: () => skiaCalls.push({ op: 'restore' }),
          drawPath(drawn: FakePath, paint: { color: string }) {
            path = drawn;
            color = paint.color;
            skiaCalls.push({ color, op: 'drawPath', path: drawn.id });
          },
        };
      },
      finishRecordingAsPicture: (): FakePicture => {
        const picture: FakePicture = { color, id: nextId++, kind: 'picture' };
        skiaCalls.push({ op: 'finishRecording', picture: picture.id, path: path?.id ?? null });
        return picture;
      },
    };
  },
  XYWHRect: (x: number, y: number, width: number, height: number) => ({ height, width, x, y }),
};

export { FillType, Skia, TextAlign, TextDirection };

type Props = Record<string, unknown> & { children?: ReactNode };

function drawing(op: string) {
  return function Drawing(props: Props) {
    skiaCalls.push({ op, ...pick(props) });
    // The drawing's own style (a Canvas's size) stays on its View, as the native view takes it.
    return (
      <View style={props.style as ViewStyle} testID={typeof props.testID === 'string' ? props.testID : op}>
        {props.children}
      </View>
    );
  };
}

// Keeps the plain props, and reduces a Skia object prop (a path or picture) to its id and colour, for the logs.
function pick(props: Props): Record<string, unknown> {
  const { children: _children, ...rest } = props;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (value !== null && typeof value === 'object' && 'kind' in value) {
      out[key] = (value as FakePath | FakePicture).id;
      if ((value as FakePicture).kind === 'picture') {
        out[`${key}Color`] = (value as FakePicture).color;
      }
    } else if (Array.isArray(value)) {
      out[key] = JSON.stringify(value);
    } else if (value === null || typeof value !== 'object') {
      out[key] = value;
    } else {
      // A Skia value without an id here (a shared value, a clip): its presence is what the tests check.
      out[key] = 'object';
    }
  }
  return out;
}

const DrawCanvas = drawing('Canvas');
// The canvas also answers redraw() through its ref, logged as a 'redraw' call.
export function Canvas({ ref, ...props }: Props & { ref?: Ref<{ redraw: () => void }> }) {
  useImperativeHandle(ref, () => ({ redraw: () => skiaCalls.push({ op: 'redraw' }) }), []);
  return <DrawCanvas {...props} />;
}
export const Paragraph = drawing('Paragraph');
export const Group = drawing('Group');
export const Path = drawing('Path');
export const Picture = drawing('Picture');
export const CornerPathEffect = drawing('CornerPathEffect');
export const Rect = drawing('Rect');
export const RoundedRect = drawing('RoundedRect');
