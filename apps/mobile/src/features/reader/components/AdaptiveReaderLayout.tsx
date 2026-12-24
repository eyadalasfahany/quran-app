import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { MINI_PLAYER_SIDE } from '@/features/audio/mini-player-metrics';

import { useReaderMiniFootprint } from '../useReaderMiniFootprint';
import { MushafControlsSlide } from './MushafControlsSlide';
import { READER_TOOLBAR_CLEARANCE } from './ReaderToolbar';

export function AdaptiveReaderLayout({
  topInset = 0,
  bottomInset = 0,
  toolbar,
  resume,
  miniPlayer,
  controlsHidden = false,
  children,
}: {
  topInset?: number;
  bottomInset?: number;
  toolbar?: ReactNode;
  // Floats centred at the bottom of the reading stage, above the mini player.
  resume?: ReactNode;
  // The reader's mini player bar, floated 28 above the bottom safe area. Passed only where the mode allows it.
  miniPlayer?: ReactNode;
  /** Mushaf's hidden controls (ADR 0104): the toolbar slides up and the mini player down, and both come back the same way. */
  controlsHidden?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const mini = useReaderMiniFootprint();
  // The bar is drawn only when it was passed and the shared footprint says it shows. The resume pill sits above it.
  const miniShown = Boolean(miniPlayer) && mini.shown && !controlsHidden;
  const resumeBottom = miniShown ? mini.bottom + mini.height + theme.space[2] : theme.space[4];

  return (
    <View style={{ flex: 1 }} testID="reader-layout">
      <View style={{ flex: 1 }} testID="reader-stage">
        <View style={{ flex: 1 }}>
          {children}
          {resume ? (
            <View
              pointerEvents="box-none"
              style={{ alignItems: 'center', bottom: resumeBottom, left: 0, position: 'absolute', right: 0 }}
              testID="reader-resume-slot"
            >
              {resume}
            </View>
          ) : null}
        </View>
        {/* The bar floats above this slot, outside its bounds; Android must not clip it. */}
        <View style={{ height: bottomInset, overflow: 'visible' }} testID="reader-mini-player-slot">
          {miniPlayer ? (
            <View
              pointerEvents="box-none"
              style={{
                bottom: bottomInset + mini.bottom,
                end: MINI_PLAYER_SIDE,
                position: 'absolute',
                start: MINI_PLAYER_SIDE,
              }}
              testID="reader-mini-player-dock"
            >
              <MushafControlsSlide
                distance={bottomInset + mini.bottom + mini.height}
                edge="bottom"
                hidden={controlsHidden}
                testID="reader-mini-player-slide"
              >
                {miniPlayer}
              </MushafControlsSlide>
            </View>
          ) : null}
        </View>
      </View>
      <View
        pointerEvents="box-none"
        style={{ end: 0, position: 'absolute', start: 0, top: 0 }}
        testID="reader-toolbar-slot"
      >
        {/* The group leaves by the height of the toolbar's fade (MushafImmersiveControls), the tallest thing in it. */}
        <MushafControlsSlide
          distance={topInset + READER_TOOLBAR_CLEARANCE + theme.space[8]}
          edge="top"
          hidden={controlsHidden}
          testID="reader-toolbar-slide"
        >
          {toolbar}
        </MushafControlsSlide>
      </View>
    </View>
  );
}
