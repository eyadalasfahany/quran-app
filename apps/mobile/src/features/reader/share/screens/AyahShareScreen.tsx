import { shareCardPalettes, type ShareCardBackgroundKey } from '@quran/design-tokens';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, PixelRatio, useWindowDimensions, View } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { useLocale } from '@/core/i18n/useLocale';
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
import { IMAGE_WIDTH, MIN_IMAGE_HEIGHT } from '../ayah-image-fit';
import { ayahImageParts, ayahImageText } from '../ayah-image-text';
import { canStep, endLimit, initialRange, stepEnd, stepStart, type AyahRange } from '../ayah-range';
import { captureAyahImage, shareAyahImage, shareFileName, type CardRef } from '../capture-ayah-image';
import { shareCaption } from '../share-caption';
import { readShareBackground, readShareMark, saveShareBackground, saveShareMark } from '../share-prefs';
import { useAyahImageFit } from '../useAyahImageFit';

// Frame AyahShareImage: the preview is 220 to 460 pt tall, following the window height less 400 pt of controls.
const PREVIEW_MIN_HEIGHT = 220;
const PREVIEW_MAX_HEIGHT = 460;
const PREVIEW_CHROME_HEIGHT = 400;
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
 * The ayah image sheet (ADR 0120): a preview of the card, the background and mark choices, the ayah range and the
 * share button. The card that is captured is drawn off screen at the width of a 1080 px image.
 */
export function AyahShareScreen({ verseKey, testID = 'ayah-share' }: { verseKey: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const sheet = useSheet();
  const { height: windowHeight } = useWindowDimensions();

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

  const [range, setRange] = useState<AyahRange>(() => initialRange(verse?.verseNumber ?? 1));
  const [fitMaxEnd, setFitMaxEnd] = useState<number | null>(null);
  const [background, setBackground] = useState<ShareCardBackgroundKey>(() => readShareBackground());
  const [mark, setMark] = useState(() => readShareMark());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const captureRef = useRef<CardRef['current']>(null);

  const versesCount = chapter?.versesCount ?? 0;
  const surahName = chapter === undefined ? '' : chapterDisplayName(chapter, locale);
  const selected = surahVerses.filter((v) => v.verseNumber >= range.start && v.verseNumber <= range.end);
  const text = ayahImageText(selected);
  const caption = shareCaption(t, surahName, range, locale);
  const markText = mark ? t('reader.share.mark') : null;
  const captionDirection = locale === 'ar' ? 'rtl' : 'ltr';
  const palette = shareCardPalettes[background];
  const captureWidth = IMAGE_WIDTH / PixelRatio.get();
  const fit = useAyahImageFit(`${text}|${markText ?? ''}`, captureWidth);

  // A text that does not fit even at the smallest size shrinks the range by one ayah and is measured again. The new
  // text is a new fit key, so this runs once per step and never loops. A single ayah stays at the smallest size.
  if (fit.overflow && range.end > range.start) {
    setFitMaxEnd(range.end - 1);
    setRange({ start: range.start, end: range.end - 1 });
  }

  const aspect = (fit.heightPx ?? MIN_IMAGE_HEIGHT) / IMAGE_WIDTH;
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

  const onMark = (value: boolean) => {
    setMark(saveShareMark(value));
  };

  const onShare = async () => {
    if (busy || fit.measuring || chapter === undefined) {
      return;
    }
    setBusy(true);
    try {
      const uri = await captureAyahImage(captureRef, shareFileName(chapter.id, range.start, range.end));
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
    fontSize: fit.fontSize,
    mark: markText,
    palette,
    parts: ayahImageParts(selected),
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
        <ShareBackgroundPicker onChange={onBackground} testID={`${testID}-background`} value={background} />
        <ShareMarkToggle onChange={onMark} testID={`${testID}-mark`} value={mark} />
        <AyahRangeRow
          can={canStep(range, versesCount, fitMaxEnd)}
          end={range.end}
          onStep={onStep}
          start={range.start}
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
        <AyahShareCard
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
