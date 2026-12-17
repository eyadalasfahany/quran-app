import {
  Canvas,
  CornerPathEffect,
  Group,
  Path,
  Picture,
  RoundedRect,
  Skia,
  type SkPath,
  type SkPicture,
} from '@shopify/react-native-skia';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { WordBox } from '@/core/mushaf-pack';
import { timing, useTheme } from '@/core/theme';
import { highlightFill, useContrastColors, type HighlightColor } from '@/shared/ui';
import { useCanvasRedraw } from '@/shared/useCanvasRedraw';
import { useScreenReaderEnabled } from '@/shared/useScreenReaderEnabled';

import { isLastOfRub, rubEndKind, type RubEndKind } from '../data/page-place';
import type { VerseRecord } from '../data/verses';
import { PAGE_VIEWBOX, pageHeightFor, scaleFor, toPage, toScreen } from '../mushaf-svg/page-layout';
import { regionAt, type PageRegionGeometry } from '../mushaf-svg/region-geometry';
import { RubEndMark } from './RubEndMark';
import type { PageLayout } from '../mushaf-svg/rewrap-layout';
import type { SvgPageModel } from '../mushaf-svg/svg-page-model';
import { pillMove, pillRectFor } from '../mushaf-svg/word-pill-rect';
import { MushafPageSkeleton } from './MushafPageSkeleton';

/**
 * The tallest canvas, in points. One Skia canvas is one GPU texture, and Metal refuses a texture over 8192 px on the
 * simulator (16384 on devices); a page zoomed to 200% outgrew it and aborted the app. Taller pages draw as stacked slices.
 * 2048 pt stays under 8192 px at 3× screens.
 */
export const CANVAS_SLICE_MAX = 2048;

/** Wait this long before washing the touched ayah, so a finger that starts a scroll flashes nothing (ADR 0104). */
export const TOUCH_WASH_DELAY_MS = 130;

export type MushafSvgPageProps = {
  page: number;
  /** Page width in screen units (pageWidthFor). */
  width: number;
  /** The inflated, parsed page; null draws the skeleton. */
  model: SvgPageModel | null;
  regions: readonly PageRegionGeometry[];
  wordBoxes: readonly WordBox[];
  /** The page's pictures for one colour (PagePictureCache, through the loader). Null until recorded; never records. */
  pictureOf: (color: string) => SkPicture | null;
  /**
   * The zoomed page (rewrap-layout.ts): its layout, whose size replaces the printed 345 × 550, and its picture for one
   * colour. Null draws the printed page at 100%.
   */
  zoomed?: { layout: PageLayout; picture: (color: string) => SkPicture | null } | null;
  /**
   * The page's tajweed colours for the view (ADR 0121 Part B), drawn over the ink. Null when the colours are off or not
   * recorded yet; the ink still draws.
   */
  tajweed?: SkPicture | null;
  /** The skeleton's height while the page is not drawn: a tall row's box (a printed page centred in it). Default: the page. */
  skeletonHeight?: number;
  highlightByVerseKey?: ReadonlyMap<string, HighlightColor>;
  placeVerseKey?: string | null;
  recitedVerseKey?: string | null;
  /** The ayah the reader has open in a sheet or the side panel (pressedVerseKey). */
  pressedVerseKey?: string | null;
  recitedWord?: number | null;
  khatmaMarkerVerseKey?: string | null;
  ayahLabel: (region: PageRegionGeometry) => string;
  onSelectVerseKey?: (verseKey: string) => void;
  onOpenAyahActions?: (verseKey: string) => void;
  /** Any tap on the page (ayah or not) replaces the ayah tap: the Mushaf toggles its controls (ADR 0104). */
  onTapPage?: () => void;
  /** Pack hizb ornaments on this page: skip a synthetic mark at the same ayah. */
  hizbAyahKeys?: ReadonlySet<string>;
  /** Rub-end metadata for ayahs on this page (`verseKey` → verse). */
  versesByKey?: ReadonlyMap<string, Pick<VerseRecord, 'id' | 'rubElHizb' | 'verseKey'>>;
  /** The ayah after the last on this page, for rub-end checks across a page break. */
  followingVerse?: Pick<VerseRecord, 'rubElHizb'> | null;
  testID?: string;
};

/**
 * One Madinah page drawn in Skia (ADR 0090 decisions 8 and 10). Layers, bottom to top: the reader's colour, the place
 * and audio washes, the recited word's pill, the artwork, and the light word (the pill's clip over a second picture).
 * Taps hit the ayah polygons. With a screen reader on, every ayah is also its own accessible button.
 */
export function MushafSvgPage({
  page,
  width,
  model,
  regions,
  wordBoxes,
  pictureOf,
  tajweed = null,
  zoomed = null,
  skeletonHeight,
  highlightByVerseKey,
  placeVerseKey = null,
  recitedVerseKey = null,
  pressedVerseKey = null,
  recitedWord = null,
  khatmaMarkerVerseKey = null,
  ayahLabel,
  onSelectVerseKey,
  onOpenAyahActions,
  onTapPage,
  hizbAyahKeys,
  versesByKey,
  followingVerse = null,
  testID,
}: MushafSvgPageProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const reduceMotion = useReducedMotion();
  const screenReader = useScreenReaderEnabled();
  // The ayah under a held finger, washed so the reader knows a long press will open it (ADR 0104).
  const [touchedVerseKey, setTouchedVerseKey] = useState<string | null>(null);
  // A zoomed page is laid out in its own units (rewrap-layout.ts); at 100% the units are the printed page's.
  const unitsWidth = zoomed === null ? PAGE_VIEWBOX.width : zoomed.layout.unitsWidth;
  const unitsHeight = zoomed === null ? PAGE_VIEWBOX.height : zoomed.layout.unitsHeight;
  const height = pageHeightFor(width, unitsWidth, unitsHeight);
  const scale = scaleFor(width, unitsWidth);
  const corner = theme.radius.sm / scale;
  const slices = Math.max(1, Math.ceil(height / CANVAS_SLICE_MAX));
  const sliceHeight = height / slices;

  const ink = model === null ? null : zoomed === null ? pictureOf(colors.ink) : zoomed.picture(colors.ink);
  const recitedBox = useMemo(
    () =>
      recitedVerseKey === null || recitedWord === null
        ? null
        : (wordBoxes.find((box) => `${box.surah}:${box.ayah}` === recitedVerseKey && box.position === recitedWord) ??
          null),
    [recitedVerseKey, recitedWord, wordBoxes],
  );
  // The light word is only drawn while a pill is; without boxes there is no pill and no light picture. Until its
  // picture is recorded (in idle), the pill draws without it.
  const light =
    recitedBox === null || model === null
      ? null
      : zoomed === null
        ? pictureOf(colors.onBrandSurface)
        : zoomed.picture(colors.onBrandSurface);

  // The page's pictures arrive from idle loads after the row mounts; each change asks the slices to draw again, since a
  // canvas in a recycled or animating row could keep showing nothing until the reader bars opened (useCanvasRedraw).
  const canvasRef = useCanvasRedraw(useMemo(() => [ink, tajweed, light, width, height], [ink, tajweed, light, width, height]));

  // The pill's rectangle lives in shared values, so the pill and the light word's clip read the same numbers.
  const pillX = useSharedValue(0);
  const pillY = useSharedValue(0);
  const pillW = useSharedValue(0);
  const pillH = useSharedValue(0);
  const last = useRef<{ page: number; box: WordBox | null }>({ box: null, page });
  useLayoutEffect(() => {
    const previous = last.current;
    last.current = { box: recitedBox, page };
    if (recitedBox === null) {
      return;
    }
    const target = pillRectFor(recitedBox);
    const sameSpot = previous.page === page ? previous.box : null;
    const slide = !reduceMotion && pillMove(sameSpot, recitedBox) === 'slide';
    const move = (value: number) => (slide ? withTiming(value, timing('fast')) : value);
    pillX.value = move(target.x);
    pillY.value = move(target.y);
    pillW.value = move(target.w);
    pillH.value = move(target.h);
  }, [page, recitedBox, reduceMotion, pillX, pillY, pillW, pillH]);
  const pillClip = useDerivedValue(() => Skia.XYWHRect(pillX.value, pillY.value, pillW.value, pillH.value));

  // The page's paths for the washes, one per ayah polygon, built once per page from the parsed points: they carry the
  // origin shift of pages 1–2, and Skia cannot read those pages' point-list polygons (it throws).
  const rubEndOverlays = useMemo(() => {
    if (versesByKey === undefined || versesByKey.size === 0) {
      return [] as { kind: RubEndKind; top: number; verseKey: string }[];
    }
    const unique = new Map<string, PageRegionGeometry>();
    for (const region of regions) {
      if (!unique.has(region.verseKey)) {
        unique.set(region.verseKey, region);
      }
    }
    const ordered = [...unique.values()].sort(
      (left, right) =>
        (versesByKey.get(left.verseKey)?.id ?? 0) - (versesByKey.get(right.verseKey)?.id ?? 0),
    );
    const overlays: { kind: RubEndKind; top: number; verseKey: string }[] = [];
    for (let index = 0; index < ordered.length; index += 1) {
      const region = ordered[index]!;
      const current = versesByKey.get(region.verseKey);
      if (current === undefined) {
        continue;
      }
      const nextRegion = ordered[index + 1];
      const next =
        nextRegion === undefined
          ? followingVerse
          : versesByKey.get(nextRegion.verseKey);
      if (!isLastOfRub(current, next)) {
        continue;
      }
      if (hizbAyahKeys?.has(region.verseKey)) {
        continue;
      }
      const box = toScreen(region.bounds, width, unitsWidth);
      overlays.push({ kind: rubEndKind(current.rubElHizb), top: box.y0, verseKey: region.verseKey });
    }
    return overlays;
  }, [followingVerse, hizbAyahKeys, regions, unitsWidth, versesByKey, width]);

  const shapes = useMemo(
    () =>
      regions.flatMap((region) => {
        if (region.subpaths.length === 0) {
          return [];
        }
        const builder = Skia.PathBuilder.Make();
        for (const points of region.subpaths) {
          builder.addPoly(points.map(([x, y]) => ({ x, y })), true);
        }
        return [{ path: builder.build() as SkPath, region }];
      }),
    [regions],
  );

  // The reader's colour (or the saved green) wins; without it, the khatma marker (not on the recited ayah) and then
  // the place and audio washes, which sit above it.
  const ownColour = (verseKey: string) => highlightFill(colors, highlightByVerseKey?.get(verseKey) ?? null);
  const baseFill = (verseKey: string) =>
    ownColour(verseKey) ??
    (khatmaMarkerVerseKey === verseKey && recitedVerseKey !== verseKey ? colors.highlightGold : undefined);
  const washFill = (verseKey: string) =>
    ownColour(verseKey) === undefined &&
    (verseKey === recitedVerseKey ||
      verseKey === placeVerseKey ||
      verseKey === pressedVerseKey ||
      verseKey === touchedVerseKey)
      ? colors.highlightActive
      : undefined;

  // Only a row that showed the skeleton fades in; a row mounted with its page ready draws at once (no blank during a fling).
  const appear = useSharedValue(reduceMotion || model !== null ? 1 : 0);
  useLayoutEffect(() => {
    if (!reduceMotion && model !== null) {
      appear.value = withTiming(1, timing('fast'));
    }
  }, [appear, model, reduceMotion]);
  const appearStyle = useAnimatedStyle(() => ({ opacity: appear.value }));

  const pressAt = (event: GestureResponderEvent) => {
    const point = toPage({ x: event.nativeEvent.locationX, y: event.nativeEvent.locationY }, width, unitsWidth);
    return regionAt(regions, point.x, point.y);
  };

  if (model === null || ink === null) {
    return (
      <View style={{ height: skeletonHeight ?? height, width }} testID={testID}>
        <MushafPageSkeleton testID={testID ? `${testID}-skeleton` : undefined} />
      </View>
    );
  }

  return (
    <Animated.View style={[{ height, width }, appearStyle]} testID={testID}>
      <Pressable
        accessible={false}
        onLongPress={(event) => {
          const hit = pressAt(event);
          if (hit !== null) {
            onOpenAyahActions?.(hit.verseKey);
          }
        }}
        onPressIn={(event) => setTouchedVerseKey(pressAt(event)?.verseKey ?? null)}
        onPressOut={() => setTouchedVerseKey(null)}
        onPress={(event) => {
          if (onTapPage !== undefined) {
            onTapPage();
            return;
          }
          const hit = pressAt(event);
          if (hit !== null) {
            onSelectVerseKey?.(hit.verseKey);
          }
        }}
        style={{ height, width }}
        testID={testID ? `${testID}-press` : undefined}
        unstable_pressDelay={TOUCH_WASH_DELAY_MS}      >
        {/* No touches on the slices: the press location stays relative to the whole page. */}
        <View pointerEvents="none" style={{ height, width }}>
          {Array.from({ length: slices }, (_, slice) => (
            <Canvas
              accessible={false}
              importantForAccessibility="no"
              key={slice}
              ref={canvasRef(slice)}
              style={{ height: sliceHeight, width }}
              testID={testID ? `${testID}-slice-${slice}` : undefined}
            >
              <Group transform={[{ translateY: -slice * sliceHeight }, { scale }]}>
                {shapes.map(({ region, path }) => {
                  const fill = baseFill(region.verseKey);
                  return fill === undefined ? null : (
                    <Path color={fill} key={`base-${region.verseKey}`} path={path}>
                      <CornerPathEffect r={corner} />
                    </Path>
                  );
                })}
                {shapes.map(({ region, path }) => {
                  const fill = washFill(region.verseKey);
                  return fill === undefined ? null : (
                    <Path color={fill} key={`wash-${region.verseKey}`} path={path}>
                      <CornerPathEffect r={corner} />
                    </Path>
                  );
                })}
                {recitedBox === null ? null : (
                  <RoundedRect
                    color={colors.brandSurface}
                    height={pillH}
                    r={corner}
                    width={pillW}
                    x={pillX}
                    y={pillY}
                  />
                )}
                <Picture picture={ink} />
                {tajweed === null ? null : <Picture picture={tajweed} />}
                {recitedBox !== null && light !== null ? (
                  <Group clip={pillClip}>
                    <Picture picture={light} />
                  </Group>
                ) : null}
              </Group>
            </Canvas>
          ))}
        </View>
        <View pointerEvents="none" style={{ height, left: 0, position: 'absolute', top: 0, width }}>
          {rubEndOverlays.map((mark) => (
            <RubEndMark
              kind={mark.kind}
              key={mark.verseKey}
              style={{ position: 'absolute', start: 4, top: mark.top }}
              testID={testID ? `${testID}-rub-end-${mark.verseKey}` : undefined}
            />
          ))}
        </View>
        {screenReader
          ? regions.map((region) => {
              const isRecited = region.verseKey === recitedVerseKey;
              const isPressed = region.verseKey === pressedVerseKey;
              const colour = highlightByVerseKey?.get(region.verseKey);
              const label =
                colour === undefined ? ayahLabel(region) : `${ayahLabel(region)} ${t(`ui.highlight.${colour}`)}`;
              const box = toScreen(region.bounds, width, unitsWidth);
              return (
                <Pressable
                  accessibilityHint={isRecited ? t('player.nowPlaying') : undefined}
                  accessibilityLabel={label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isRecited || isPressed }}
                  key={`ayah-${region.verseKey}`}
                  onLongPress={() => onOpenAyahActions?.(region.verseKey)}
                  onPress={() => onSelectVerseKey?.(region.verseKey)}
                  style={{
                    height: box.y1 - box.y0,
                    left: box.x0,
                    position: 'absolute',
                    top: box.y0,
                    width: box.x1 - box.x0,
                  }}
                  testID={testID ? `${testID}-ayah-${region.verseKey}` : undefined}
                />
              );
            })
          : null}
      </Pressable>
    </Animated.View>
  );
}
