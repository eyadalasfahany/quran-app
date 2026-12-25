import { shareCardPalettes, type ShareCardBackgroundKey } from '@quran/design-tokens';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, PixelRatio, useWindowDimensions, View } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { useLocale } from '@/core/i18n/useLocale';
import type { SvgMushafKey } from '@/core/mushaf-pack';
import { isRiwayahTextKey } from '@/core/riwayah-text';
import { useTheme } from '@/core/theme';
import { SheetHeader, V2PillButton } from '@/shared/ui';

import { getChapter, chapterDisplayName } from '../../data/chapters';
import { getVerseByKey, getVersesBySurah } from '../../data/verses';
import { SheetFrame } from '../../components/SheetFrame';
import { SheetScrollView } from '../../components/SheetScrollView';
import { useSheet } from '../../components/sheet-context';
import { AyahRangeRow } from '../components/AyahRangeRow';
import { AyahSharePreview } from '../components/AyahSharePreview';
import { AyahShareCard } from '../components/AyahShareCard';
import { AyahShareNote } from '../components/AyahShareNote';
import { ShareBackgroundPicker } from '../components/ShareBackgroundPicker';
import { ShareMarkToggle } from '../components/ShareMarkToggle';
import { ShareShapePicker } from '../components/ShareShapePicker';
import { SHARE_SHAPE_SPECS, type ShareShape } from '../ayah-image-fit';
import { ayahImageParts, ayahImageText } from '../ayah-image-text';
import { canStep, endLimit, initialRange, stepEnd, stepStart, type AyahRange } from '../ayah-range';
import { captureAyahImage, shareAyahImage, shareFileName, type CardRef } from '../capture-ayah-image';
import { shareCaption } from '../share-caption';
import { readShareBackground, readShareMark, readShareShape, saveShareBackground, saveShareMark, saveShareShape } from '../share-prefs';
import { useAyahImageFit } from '../useAyahImageFit';
import { useShownRiwayahText } from '../../riwayah-reading';
import { riwayahDisplayRange, riwayahImageParts, riwayahImageText, riwayahUnitOf } from '../riwayah-share';

// Frame AyahShareImage: the preview is 220 to 460 pt tall, following the window height less 500 pt of controls.
const PREVIEW_MIN_HEIGHT = 220;
const PREVIEW_MAX_HEIGHT = 460;
const PREVIEW_CHROME_HEIGHT = 500;
// Frame AyahShareImage: 12 pt between the sheet's blocks, 20 pt under the last one.
const SHEET_GAP = 12;
const SHEET_PADDING_BOTTOM = 20;

const SHARE_ICON = { ios: 'square.and.arrow.up', android: 'share' } as const;

// The capture card is drawn off screen, not hidden: it must stay mounted and opaque, because it is what gets captured.
const OFFSCREEN_LEFT = -10000;

function openContentExecutor(): SqlExecutor | null {
  try {
    return openContentDb().executor;
  } catch {
    return null;
  }
}

/**
 * The ayah image sheet (ADR 0120): a preview of the card, the shape, background and mark choices, the ayah range and the
 * share button. The card that is captured is drawn off screen at the size of the PNG (1080 × 1920 or 1920 × 1080).
 */
export function AyahShareScreen({ verseKey, testID = 'ayah-share' }: { verseKey: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const sheet = useSheet();
  const { height: windowHeight } = useWindowDimensions();
  // The shown riwayah of the ayah the image is for (ADR 0100). Absent, or not ready, the image is Hafs.
  const params = useLocalSearchParams<{ riwayah?: string }>();
  const shownKey: SvgMushafKey = typeof params.riwayah === 'string' && isRiwayahTextKey(params.riwayah) ? params.riwayah : 'hafs';
  const { source } = useShownRiwayahText(shownKey);

  const executor = useMemo(() => openContentExecutor(), []);
  const verse = useMemo(
    () => (executor === null ? undefined : getVerseByKey(executor, verseKey)),
    [executor, verseKey],
  );
  const chapterId = verse?.chapterId;
  const chapter = useMemo(
    () => (executor === null || chapterId === undefined ? undefined : getChapter(executor, chapterId)),
    [executor, chapterId],
  );
  const surahVerses = useMemo(
    () => (executor === null || chapterId === undefined ? [] : getVersesBySurah(executor, chapterId)),
    [executor, chapterId],
  );
  // The riwayah's groups of this surah, when its text is ready and readable: the image then steps by group.
  const groupList = useMemo(() => {
    if (source === undefined || chapterId === undefined) {
      return null;
    }
    try {
      const groups = source.groups(chapterId);
      return groups !== null && groups.length > 0 ? groups : null;
    } catch {
      return null;
    }
  }, [source, chapterId]);
  const hafsNumber = verse?.verseNumber ?? 1;

  const openingRange = () => initialRange(groupList === null ? hafsNumber : riwayahUnitOf(groupList, hafsNumber));
  const [range, setRange] = useState<AyahRange>(openingRange);
  // A range counts Hafs ayat or the riwayah's groups. When the riwayah's text arrives, or goes, the range starts again on
  // the tapped ayah: the old count would name another ayah.
  const countsGroups = groupList !== null;
  const [rangeCountsGroups, setRangeCountsGroups] = useState(countsGroups);
  if (countsGroups !== rangeCountsGroups) {
    setRangeCountsGroups(countsGroups);
    setRange(openingRange());
  }
  const [fitMaxEnd, setFitMaxEnd] = useState<number | null>(null);
  const [background, setBackground] = useState<ShareCardBackgroundKey>(() => readShareBackground());
  const [mark, setMark] = useState(() => readShareMark());
  const [shape, setShape] = useState<ShareShape>(() => readShareShape());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const captureRef = useRef<CardRef['current']>(null);

  // The range counts the riwayah's groups when they are shown, and the surah's ayat otherwise.
  const versesCount = groupList === null ? (chapter?.versesCount ?? 0) : groupList.length;
  const surahName = chapter === undefined ? '' : chapterDisplayName(chapter, locale);
  const selectedHafs = surahVerses.filter((v) => v.verseNumber >= range.start && v.verseNumber <= range.end);
  const selectedGroups = groupList === null ? [] : groupList.slice(range.start - 1, range.end);
  const text = groupList === null ? ayahImageText(selectedHafs) : riwayahImageText(selectedGroups);
  const parts = groupList === null ? ayahImageParts(selectedHafs) : riwayahImageParts(selectedGroups);
  // The riwayah's own numbers for the caption and the steppers; the Hafs range otherwise.
  const shownRange = groupList === null ? range : riwayahDisplayRange(groupList, range);
  const face = groupList === null ? undefined : source?.face;
  const riwayahName = groupList === null ? null : t(`reader.mushafs.${shownKey}.name`);
  const caption =
    riwayahName === null
      ? shareCaption(t, surahName, range, locale)
      : `${shareCaption(t, surahName, shownRange, locale)} · ${t('reader.riwayah.shareCaption', { name: riwayahName })}`;
  const captionDirection = locale === 'ar' ? 'rtl' : 'ltr';
  const palette = shareCardPalettes[background];
  const spec = SHARE_SHAPE_SPECS[shape];
  const captureWidth = spec.width / PixelRatio.get();
  const fitKey = `${shape}|${face ?? ''}|${text}|${mark ? 'logo' : ''}`;
  const fit = useAyahImageFit(fitKey, captureWidth, shape);

  // A text that does not fit even at the smallest size shrinks the range by one ayah and is measured again. The new
  // text is a new fit key, so this runs once per step and never loops. A single ayah stays at the smallest size.
  if (fit.overflow && range.end > range.start) {
    setFitMaxEnd(range.end - 1);
    setRange({ start: range.start, end: range.end - 1 });
  }

  const aspect = (fit.heightPx ?? spec.height) / spec.width;
  const limit = endLimit(range, versesCount, fitMaxEnd);
  const note = failed
    ? t('reader.share.failed')
    : limit === 'count'
      ? t('reader.share.limitCount')
      : limit === 'fit'
        ? t('reader.share.limitFit')
        : null;
  const previewHeight = Math.max(PREVIEW_MIN_HEIGHT, Math.min(PREVIEW_MAX_HEIGHT, windowHeight - PREVIEW_CHROME_HEIGHT));

  const onStep = (which: 'start' | 'end', delta: -1 | 1) => {
    if (which === 'start') {
      setRange(stepStart(range, delta, versesCount));
      setFitMaxEnd(null);
    } else {
      setRange(stepEnd(range, delta, versesCount, fitMaxEnd));
    }
    setFailed(false);
  };

  const onBackground = (key: ShareCardBackgroundKey) => {
    setBackground(saveShareBackground(key));
  };

  // The limit was measured for the other shape, so it is found again for this one.
  const onShape = (value: ShareShape) => {
    setShape(saveShareShape(value));
    setFitMaxEnd(null);
    setFailed(false);
  };

  const onMark = (value: boolean) => {
    setMark(saveShareMark(value));
  };

  const onShare = async () => {
    if (busy || fit.measuring || chapter === undefined) {
      return;
    }
    setBusy(true);
    try {
      const uri = await captureAyahImage(captureRef, shareFileName(chapter.id, shownRange.start, shownRange.end));
      await shareAyahImage(uri, t('reader.share.imageTitle'));
    } catch {
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(t('reader.share.failed'));
    } finally {
      setBusy(false);
    }
  };

  if (verse === undefined || chapter === undefined) {
    return <SheetFrame testID={testID}>{null}</SheetFrame>;
  }

  const cardProps = {
    caption,
    captionDirection,
    face,
    fontSize: fit.fontSize,
    showLogo: mark,
    palette,
    parts,
    shape,
    text,
  } as const;

  return (
    <SheetFrame testID={testID}>
      <View style={{ paddingHorizontal: theme.space[4] }}>
        <SheetHeader
          closeLabel={t('reader.share.close')}
          onClose={() => sheet?.close()}
          size="large"
          subtitle={caption}
          testID={`${testID}-header`}
          title={t('reader.share.imageTitle')}
        />
      </View>
      <SheetScrollView
        contentContainerStyle={{
          gap: SHEET_GAP,
          paddingBottom: SHEET_PADDING_BOTTOM,
          paddingHorizontal: theme.space[4],
        }}
        testID={`${testID}-scroll`}
      >
        <AyahSharePreview
          aspect={aspect}
          cardProps={cardProps}
          height={previewHeight}
          label={t('reader.share.previewLabel', { caption })}
          testID={`${testID}-preview`}
        />
        <ShareShapePicker onChange={onShape} testID={`${testID}-shape`} value={shape} />
        <ShareBackgroundPicker onChange={onBackground} testID={`${testID}-background`} value={background} />
        <ShareMarkToggle onChange={onMark} testID={`${testID}-mark`} value={mark} />
        <AyahRangeRow
          can={canStep(range, versesCount, fitMaxEnd)}
          end={shownRange.end}
          onStep={onStep}
          start={shownRange.start}
          testID={`${testID}-range`}
        />
        <AyahShareNote message={note} testID={`${testID}-note`} />
        <V2PillButton
          chevron={false}
          disabled={busy || fit.measuring}
          fullWidth
          icon={SHARE_ICON}
          label={t('reader.share.shareButton')}
          onPress={() => void onShare()}
          testID={`${testID}-share`}
        />
      </SheetScrollView>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{ left: OFFSCREEN_LEFT, position: 'absolute', top: 0 }}
      >
        {/* A new card per measurement: most cards are exactly the image's height, and React Native reports a layout only
            when it changes, so a card that was kept would never report the next text. */}
        <AyahShareCard
          key={`${fitKey}|${fit.fontSize}`}
          {...cardProps}
          onLayout={fit.onLayout}
          ref={captureRef}
          testID={`${testID}-capture`}
          width={captureWidth}
        />
      </View>
    </SheetFrame>
  );
}
