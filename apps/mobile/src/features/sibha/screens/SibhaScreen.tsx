import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';

import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useIsShortWindow } from '@/core/layout/useWindowClass';
import { useTheme } from '@/core/theme';
import { AzkarTapSurface } from '@/features/azkar/components/AzkarTapSurface';
import { azkarHref, goBackOr } from '@/features/azkar/routes';
import { ConfirmDialog, Screen } from '@/shared/ui';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';

import { isPresetTarget, toggleTarget } from '../data/model';
import { SIBHA_COUNTER_HEIGHT_RATIO, sibhaRingSize } from '../data/ring-layout';
import { useSibha } from '../hooks/useSibha';
import { SibhaBackdrop } from '../components/SibhaBackdrop';
import { SibhaCounter } from '../components/SibhaCounter';
import { SibhaCustomTargetSheet } from '../components/SibhaCustomTargetSheet';
import { SibhaEditLabelButton } from '../components/SibhaEditLabelButton';
import { SibhaHint } from '../components/SibhaHint';
import { SibhaLabelField, type SibhaLabelInput } from '../components/SibhaLabelField';
import { SibhaTargetChips, type SibhaChoice } from '../components/SibhaTargetChips';
import { SibhaTopBar } from '../components/SibhaTopBar';

type Area = { width: number; height: number };
// The hint's line and the gap above it (frame SibhaV2: 27 pt line, 20 pt gap under the tassel).
const HINT_ROOM = 48;
const NO_AREA: Area = { width: 0, height: 0 };

const RESET_ICON = { ios: 'arrow.counterclockwise', android: 'restart_alt' } as const;

/**
 * The misbaha (screens/, #Sibha, SibhaV2): a full-screen counter over a calm scene. A tap anywhere that is not a button
 * counts; the top row closes and resets; the bar sets the target (or «بلا حد», no limit); the label is the user's own, and
 * «تعديل التسمية» focuses it. Reset asks first, in the shared ConfirmDialog. No phrase is supplied (ADR 0034 §4). Composition
 * only: the counter, its state and the sheets are in their own files.
 *
 * The bead string is sized to the space it gets (ADR 0036), counter height included. In a short window (a landscape phone)
 * the bar and hint move beside the counter, so the screen fits without scrolling. The scene runs full-bleed, so the screen
 * clears the safe area and the tab rail itself.
 */
export function SibhaScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();
  const railSide = useTabRailSideInset();
  const short = useIsShortWindow();
  const sibha = useSibha();
  // The hook returns a fresh object each render, so its fields are taken apart: the callbacks and values below keep
  // their identity between taps, and the memoised sections below do not re-render when the count changes.
  const { chooseTarget, count, label, rounds, setLabel, tap, target } = sibha;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [area, setArea] = useState<Area>(NO_AREA);
  const labelRef = useRef<SibhaLabelInput>(null);
  // While the label is being edited a tap only ends the edit (the keyboard closes); counting resumes after it.
  const [editing, setEditing] = useState(false);
  const startEditing = useCallback(() => setEditing(true), []);
  const stopEditing = useCallback(() => setEditing(false), []);
  const onTap = useMemo(() => (editing ? () => labelRef.current?.blur() : tap), [editing, tap]);
  const onArea = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
  }, []);
  // The counter is taller than the string by SIBHA_COUNTER_HEIGHT_RATIO, so the height the string may take is smaller.
  // In a tall window the hint sits under the tassel inside the same area (frame SibhaV2), so its line comes off first.
  const hintRoom = short ? 0 : HINT_ROOM;
  const ringSize = sibhaRingSize(Math.min(area.width, (area.height - hintRoom) / SIBHA_COUNTER_HEIGHT_RATIO));

  const openReset = useCallback(() => setResetOpen(true), []);
  const closeScreen = useCallback(() => goBackOr(azkarHref.homeTab), []);

  const choose = useCallback(
    (choice: SibhaChoice) => {
      if (choice === 'custom') {
        setSheetOpen(true);
        return;
      }
      if (choice === 'none') {
        chooseTarget(null);
        return;
      }
      chooseTarget(toggleTarget(target, choice));
    },
    [chooseTarget, target],
  );

  // Memoised elements: React skips an element that is the same object as last render, so a tap re-renders the counter
  // alone.
  const topBar = useMemo(() => <SibhaTopBar onClose={closeScreen} onReset={openReset} />, [closeScreen, openReset]);
  const labelField = useMemo(
    () => (
      // Figma: 12 pt under the top bar, the link right under the label, 31 pt above the string's box (the surface's
      // 20 pt gap adjusted).
      <View style={{ alignItems: 'center', marginBottom: theme.space[3] - 1, marginTop: theme.space[3] - theme.space[5] }}>
        <SibhaLabelField onBlur={stopEditing} onChangeText={setLabel} onFocus={startEditing} ref={labelRef} value={label} />
        <SibhaEditLabelButton inputRef={labelRef} />
      </View>
    ),
    [label, setLabel, startEditing, stopEditing, theme.space],
  );
  const hint = useMemo(() => <SibhaHint />, []);
  const chips = useMemo(() => <SibhaTargetChips onChoose={choose} target={target} />, [choose, target]);

  // Tall window (frame SibhaV2): the string hangs right under the label, the hint under the tassel, and the target bar
  // keeps the foot of the screen. Short window: the counter is centred beside the hint and the bar.
  const counter = (
    <View
      onLayout={onArea}
      style={{ alignItems: 'center', flex: 1, gap: theme.space[5], justifyContent: short ? 'center' : 'flex-start' }}
      testID="sibha-counter-area"
    >
      <SibhaCounter count={count} onReset={openReset} onTap={onTap} rounds={rounds} size={ringSize} target={target} />
      {short ? null : hint}
    </View>
  );

  return (
    <Screen railInset={false} sideInsets={false} testID="screen-sibha" topInset={false}>
      <SibhaBackdrop />
      <AzkarTapSurface
        onTap={onTap}
        style={{
          flex: 1,
          gap: theme.space[5],
          paddingBottom: insets.bottom + theme.space[4],
          paddingEnd: insets.end + theme.space[4],
          paddingStart: insets.start + railSide + theme.space[4],
          paddingTop: insets.top + theme.space[2],
        }}
        testID="sibha-tap-surface"
      >
        {topBar}
        {/* The Discover tour's sibha step (ADR 0053): a tap on the screen counts and completes it. */}
        <DiscoverTipCard id="worship.sibha" />
        {labelField}
        {short ? (
          <View style={{ flex: 1, flexDirection: 'row', gap: theme.space[5] }} testID="sibha-row">
            {counter}
            <View style={{ flex: 1, gap: theme.space[5], justifyContent: 'center' }}>
              {hint}
              {chips}
            </View>
          </View>
        ) : (
          <>
            {counter}
            {chips}
          </>
        )}
      </AzkarTapSurface>
      <SibhaCustomTargetSheet
        initialValue={isPresetTarget(sibha.target) ? null : sibha.target}
        onClose={() => setSheetOpen(false)}
        onSave={(value) => {
          sibha.chooseTarget(value);
          setSheetOpen(false);
        }}
        visible={sheetOpen}
      />
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('sibha.resetConfirm')}
        destructive
        icon={RESET_ICON}
        message={t('sibha.resetBody')}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          sibha.reset();
          setResetOpen(false);
        }}
        testID="sibha-reset-dialog"
        title={t('sibha.resetTitle')}
        visible={resetOpen}
      />
    </Screen>
  );
}
