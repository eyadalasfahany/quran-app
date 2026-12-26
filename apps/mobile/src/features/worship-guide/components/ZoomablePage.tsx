import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { spring } from '@/core/theme/motion';
import type { MapView } from '@/features/seerah/logic/zoom';

import { doubleTapPage, FIT_VIEW, isZoomed, panPage, pinchPage, settlePage } from './zoom-values';

type Values = { scale: { value: number }; tx: { value: number }; ty: { value: number } };

function readView(values: Values): MapView {
  'worklet';
  return { scale: values.scale.value, tx: values.tx.value, ty: values.ty.value };
}

function writeView(values: Values, view: MapView): void {
  'worklet';
  values.scale.value = view.scale;
  values.tx.value = view.tx;
  values.ty.value = view.ty;
}

/**
 * A booklet page picture that zooms (ADR 0158): pinch from 1× to 4×, drag only while zoomed (so the pager still swipes
 * when fitted), and a double tap to 2.5× and back. The picture is drawn `contain` in a frame of `width` × `height`; the
 * frame takes the gestures and the picture moves inside it. Reduce Motion jumps instead of springing. `resetKey` puts the
 * picture back to fitted when it changes. The zoom state is reported through `onZoomChange`.
 */
export function ZoomablePage({
  uri,
  label,
  width,
  height,
  onZoomChange,
  resetKey,
  testID = 'worship-book-zoomable-page',
}: {
  uri: string;
  label: string;
  width: number;
  height: number;
  onZoomChange: (zoomed: boolean) => void;
  resetKey: string | number;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion();
  const frame = { height, width };
  // Made here, on the JS thread: `spring()` is not a worklet, and calling it inside a gesture crashed the app (26 Dec 2026).
  const springConfig = spring();
  const scale = useSharedValue(FIT_VIEW.scale);
  const tx = useSharedValue(FIT_VIEW.tx);
  const ty = useSharedValue(FIT_VIEW.ty);
  const values = { scale, tx, ty };
  const [zoomed, setZoomed] = useState(false);
  const zoomedRef = useRef(false);

  // The latest callback, read through a ref so a new function from the parent does not reset the page.
  const onZoomRef = useRef(onZoomChange);
  useEffect(() => {
    onZoomRef.current = onZoomChange;
  });
  const commitZoom = useCallback((next: boolean) => {
    if (zoomedRef.current === next) {
      return;
    }
    zoomedRef.current = next;
    setZoomed(next);
    onZoomRef.current(next);
  }, []);

  useEffect(() => {
    writeView(values, FIT_VIEW);
    commitZoom(false);
    // `values` is three stable shared values; the page goes back to fitted only when the key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, commitZoom]);

  const toView = (view: MapView) => {
    'worklet';
    if (reduceMotion) {
      writeView(values, view);
      return;
    }
    scale.value = withSpring(view.scale, springConfig);
    tx.value = withSpring(view.tx, springConfig);
    ty.value = withSpring(view.ty, springConfig);
  };

  const pan = usePanGesture({
    enabled: zoomed,
    onUpdate: (event) => {
      'worklet';
      writeView(values, panPage(readView(values), { x: event.changeX, y: event.changeY }, frame));
    },
    onDeactivate: () => {
      'worklet';
      toView(settlePage(readView(values), frame));
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      'worklet';
      writeView(values, pinchPage(readView(values), event.scaleChange, { x: event.focalX, y: event.focalY }, frame));
    },
    onDeactivate: () => {
      'worklet';
      const view = settlePage(readView(values), frame);
      toView(view);
      scheduleOnRN(commitZoom, isZoomed(view));
    },
  });
  const tap = useTapGesture({
    numberOfTaps: 2,
    onActivate: (event) => {
      'worklet';
      const view = doubleTapPage(readView(values), { x: event.x, y: event.y }, frame);
      toView(view);
      scheduleOnRN(commitZoom, isZoomed(view));
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  // A transform, never width and height: React Native requests and decodes the picture again at each new layout size.
  const pictureStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessibilityLabel={label}
        accessibilityRole="image"
        accessible
        // The picture's origin is its top-left corner in both directions: the frame stays LTR.
        style={{ direction: 'ltr', height, overflow: 'hidden', width }}
        testID={testID}
      >
        <Animated.View style={[{ height, left: 0, position: 'absolute', top: 0, transformOrigin: 'top left', width }, pictureStyle]}>
          <Image resizeMode="contain" source={{ uri }} style={{ height: '100%', width: '100%' }} testID={`${testID}-image`} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
