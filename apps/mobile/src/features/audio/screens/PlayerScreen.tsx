import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWindowClass } from '@/core/layout';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { READING_COLUMN_MAX } from '@/features/reader/layout';

import { GradientFill } from '@/shared/ui/GradientFill';

import { useContentDb } from '@/core/db/content/open';

import { useDoneCountsByReciter } from '../data/downloads';
import { NowPlayingAyah } from '../components/NowPlayingAyah';
import { NowPlayingTitle } from '../components/NowPlayingTitle';
import { PlayerAyahCard } from '../components/PlayerAyahCard';
import { PlayerControlsCard } from '../components/PlayerControlsCard';
import { PlayerCurrentReciterCard } from '../components/PlayerCurrentReciterCard';
import { PlayerErrorNotice } from '../components/PlayerErrorNotice';
import { PlayerFavoriteButton } from '../components/PlayerFavoriteButton';
import { PlayerHeader } from '../components/PlayerHeader';
import { PlayerHost } from '../components/PlayerHost';
import { PlayerMoreSheet } from '../components/PlayerMoreSheet';
import { PlayerProgress } from '../components/PlayerProgress';
import { PlayerRangeMenu } from '../components/PlayerRangeMenu';
import { PlayerReciterSheet } from '../components/PlayerReciterSheet';
import { PlayerScrollView } from '../components/PlayerScrollView';
import { PlayerTransport } from '../components/PlayerTransport';
import { usePlayerHost } from '../components/player-host-context';
import { usePlayerMeasures, type PlayerPart } from '../hooks/usePlayerMeasures';
import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { useReciterCatalogue } from '../hooks/useReciterCatalogue';
import { usePlayerView } from '../hooks/usePlayerView';
import { PLAYER_COLUMN_GAP, fitPlayerColumn } from '../player-fit';
import { nextAyah, pause, previousAyah, resume, seek } from '../player';
import { usePlayerStore } from '../playerStore';
import { clearPendingPackPick } from '../reciter-playback';

// Frame padding from the #Player frame: 52 top, 24 sides (theme.space[6]), 30 bottom. The safe area wins when it is larger.
const FRAME_PADDING_TOP = 52;
const FRAME_PADDING_BOTTOM = 30;

// The column's fixed parts, in order. The ayah card (or the notice in its place) is sized by fitPlayerColumn and sits
// under the header; the title row follows. The glass controls card and reciter card are fixed; «تغيير» opens the
// reciters as a sheet.
const FIXED_PARTS: readonly PlayerPart[] = ['header', 'title', 'controls', 'reciter'];

// The header reads the host for its close. It is a separate component so PlayerBody does not read the host context:
// the host context changes with its overlay, and a body that re-rendered on that would hand the overlay a new element
// each time, which the overlay sets again (a render loop).
function PlayerTopBar({ onMore, surah }: { onMore: () => void; surah: string }) {
  const host = usePlayerHost();
  return <PlayerHeader onMinimize={host.close} onMore={onMore} surah={surah} />;
}

// The full player. It composes the audio components and wires them to playerStore; it draws no UI of its own.
// The player is hosted by PlayerHost, which slides it up on open and lets a drag close it.
export function PlayerScreen() {
  return (
    <PlayerHost>
      <PlayerBody />
    </PlayerHost>
  );
}

// The player fills the window and does not scroll as a page on a phone-height window. The ayah card fills the room
// the fixed parts leave, with the ayah centred; a longer ayah scrolls its own text inside it. Only when even a one-line card does not fit (a short window, or a very large text size) does the column scroll
// as a whole. See player-fit.ts.
function PlayerBody() {
  const theme = useTheme();
  const palette = usePlayerPalette();
  const insets = useSafeAreaInsets();
  const sides = useScreenInsets();
  const windowClass = useWindowClass();
  const view = usePlayerView();
  const { ready } = useContentDb();
  const doneCounts = useDoneCountsByReciter();
  const { reciters } = useReciterCatalogue(ready);
  const activeWord = usePlayerStore((state) => state.activeWord);
  const reciterId = usePlayerStore((state) => state.reciterId);
  const measures = usePlayerMeasures();
  const darkPlayer = theme.name === 'dark';
  const reciterDownloads = reciterId === null ? 0 : (doneCounts[reciterId] ?? 0);
  const previewCount = reciters.filter((reciter) => reciter.resourceId !== reciterId).length;
  // The «•••» sheet and the range picker open one at a time: the sheet hands off to the picker.
  const [moreOpen, setMoreOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [recitersOpen, setRecitersOpen] = useState(false);

  // Leaving the player drops a download's pending switch (the user chose to leave; ADR 0062 decision 7).
  useEffect(() => () => {
    clearPendingPackPick();
  }, []);

  const paddingTop = Math.max(insets.top, FRAME_PADDING_TOP);
  const paddingBottom = Math.max(insets.bottom, FRAME_PADDING_BOTTOM);
  const available = measures.screenHeight === null ? null : measures.screenHeight - paddingTop - paddingBottom;
  // A load error replaces the ayah card; otherwise the card shows once an ayah is active.
  const notice = view.error;
  const ayah = notice === null ? view.ayah : null;
  const fixedParts = notice === null ? FIXED_PARTS : [...FIXED_PARTS, 'notice' as const];
  const fit = fitPlayerColumn({
    available,
    fixedCount: fixedParts.length,
    fixedHeight: measures.sumOf(fixedParts),
    hasCard: ayah !== null,
  });

  const togglePlay = () => {
    if (view.isPlaying) {
      pause();
      return;
    }
    void resume();
  };

  const framePadding = {
    alignItems: 'center' as const,
    paddingBottom,
    paddingEnd: theme.space[6] + sides.end,
    paddingStart: theme.space[6] + sides.start,
    paddingTop,
  };

  const column = (
    <View
      style={{
        flexGrow: 1,
        gap: PLAYER_COLUMN_GAP,
        maxWidth: windowClass === 'expanded' ? READING_COLUMN_MAX : undefined,
        width: '100%',
      }}
    >
      <View onLayout={measures.onPartLayout('header')} testID="player-part-header">
        <PlayerTopBar onMore={() => setMoreOpen(true)} surah={view.surahName} />
      </View>
      {notice !== null ? (
        <View onLayout={measures.onPartLayout('notice')} testID="player-part-notice">
          <PlayerErrorNotice code={notice} />
        </View>
      ) : null}
      {ayah !== null ? (
        <PlayerAyahCard>
          <NowPlayingAyah
            activeWord={activeWord}
            counter={ayah.counter}
            label={ayah.label}
            // On one page the card fills the room above the bottom group, its ayah centred, so no blank band
            // opens mid-screen; when the column scrolls, the card is its text's height up to the cap.
            height={fit.scrolls ? undefined : (fit.cardMaxHeight ?? undefined)}
            maxHeight={fit.scrolls ? (fit.cardMaxHeight ?? undefined) : undefined}
            playing={view.isPlaying}
            words={ayah.words}
          />
        </PlayerAyahCard>
      ) : null}
      {/* marginTop auto: the title, the controls and the reciter card sit at the bottom of the column. */}
      <View
        onLayout={measures.onPartLayout('title')}
        style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], justifyContent: 'space-between', marginTop: 'auto' }}
        testID="player-part-title"
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <NowPlayingTitle reciter={view.reciterName} style={view.styleLabel} surah={view.surahName} />
        </View>
        <PlayerFavoriteButton reciterId={reciterId} />
      </View>
      <View onLayout={measures.onPartLayout('controls')} testID="player-part-controls">
        <PlayerControlsCard testID="player-controls-card">
          <PlayerProgress durationMs={view.durationMs} onSeek={seek} positionMs={view.positionMs} />
          <PlayerTransport
            isPlaying={view.isPlaying}
            onNext={() => void nextAyah()}
            onPrevious={() => void previousAyah()}
            onTogglePlay={togglePlay}
            stepsEnabled={view.stepsEnabled}
            versesCount={view.versesCount}
          />
        </PlayerControlsCard>
      </View>
      <View onLayout={measures.onPartLayout('reciter')} testID="player-part-reciter">
        <PlayerCurrentReciterCard
          downloaded={reciterDownloads > 0}
          name={view.reciterName}
          onChange={() => setRecitersOpen(true)}
          previewCount={previewCount}
          testID="player-current-reciter"
        />
      </View>
    </View>
  );

  return (
    <View
      onLayout={measures.onScreenLayout}
      style={{ backgroundColor: darkPlayer ? undefined : palette.bg, flex: 1 }}
      testID="player-screen"
    >
      {darkPlayer ? (
        <GradientFill
          colors={[theme.colors.brand, theme.colors.playerBg, theme.colors.qiblaBezelTo]}
          direction="vertical"
          testID="player-screen-backdrop"
        />
      ) : null}
      <View style={{ flex: 1 }}>
      {fit.scrolls ? (
        <PlayerScrollView contentContainerStyle={{ ...framePadding, flexGrow: 1 }} scrollEnabled testID="player-scroll">
          {column}
        </PlayerScrollView>
      ) : (
        <View style={{ ...framePadding, flex: 1 }} testID="player-column">
          {column}
        </View>
      )}
      {moreOpen ? (
        <PlayerMoreSheet
          onClose={() => setMoreOpen(false)}
          onOpenRange={() => {
            setMoreOpen(false);
            setRangeOpen(true);
          }}
          versesCount={view.versesCount}
          visible
        />
      ) : null}
      {rangeOpen ? <PlayerRangeMenu onClose={() => setRangeOpen(false)} visible /> : null}
      {recitersOpen ? <PlayerReciterSheet onClose={() => setRecitersOpen(false)} visible /> : null}
      </View>
    </View>
  );
}
