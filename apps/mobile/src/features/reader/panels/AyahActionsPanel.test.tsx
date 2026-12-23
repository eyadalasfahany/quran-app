import { useMemo, type ReactNode } from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Platform, Share } from 'react-native';
import { GestureHandlerRootView, usePanGesture, type PanGesture } from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { themes } from '@/core/theme';
import { pause } from '@/features/audio/player';
import { playVerse } from '@/features/audio/play-verse';
import { usePlayerStore } from '@/features/audio/playerStore';
import { getHighlights, listBookmarks } from '@/features/library/data';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { openUserTestStore } from '../../../../jest/user-test-db';
import { createPlan } from '@/features/khatma/data';
import { getKhatmaMarkerVerseId } from '@/features/khatma/data/repository';

import { SheetContext, type SheetContextValue } from '../components/sheet-context';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { AyahActionsPanel } from './AyahActionsPanel';

const mockContentExecutor: { current: SqlExecutor | null } = { current: null };

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockContentExecutor.current === null) {
      throw new Error('content db unavailable');
    }
    return { executor: mockContentExecutor.current };
  },
}));

/** A mid-detent sheet around the content, with a real pan gesture and the given expand. */
function InSheet({ expand, children }: { expand: () => void; children: ReactNode }) {
  const panGesture: PanGesture = usePanGesture({});
  const scrollOffset: SharedValue<number> = useSharedValue(0);
  const scrollTouched: SharedValue<boolean> = useSharedValue(false);
  const value = useMemo<SheetContextValue>(
    () => ({ close: jest.fn(), collapse: jest.fn(), detent: 'mid', expand, panGesture, scrollOffset, scrollTouched }),
    [expand, panGesture, scrollOffset, scrollTouched],
  );
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SheetContext.Provider value={value}>{children}</SheetContext.Provider>
    </GestureHandlerRootView>
  );
}

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => globalThis.crypto.randomUUID() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/features/audio/player', () => ({
  ...jest.requireActual<typeof import('@/features/audio/player')>('@/features/audio/player'),
  pause: jest.fn(),
}));
jest.mock('@/features/audio/play-verse', () => ({
  ...jest.requireActual<typeof import('@/features/audio/play-verse')>('@/features/audio/play-verse'),
  playVerse: jest.fn(() => Promise.resolve()),
}));

const SHOWN = { includeHiddenElements: true } as const;

function shareOnAndroid<T>(run: () => Promise<T>): Promise<T> {
  const os = Platform.OS;
  Platform.OS = 'android';
  return run().finally(() => {
    Platform.OS = os;
  });
}

const AYAH_1_2 = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ';
const REFERENCE = 'الفاتحة · الآية ٢';

// The seven action tiles, in the order the ayah sheet shows them (ADR 0014).
function panel(overrides: Partial<Parameters<typeof AyahActionsPanel>[0]> = {}) {
  return (
    <AyahActionsPanel
      bookmarked={false}
      highlight={null}
      note={null}
      page={1}
      reference={REFERENCE}
      textUthmani={AYAH_1_2}
      verseId={2}
      verseNumber={2}
      {...overrides}
    />
  );
}

describe('AyahActionsPanel', () => {
  beforeEach(() => {
    mockContentExecutor.current = null;
    resetReaderSettingsStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.mocked(router.push).mockClear();
  });

  it('renders the highlight row and the actions grid, with play primary', async () => {
    const view = await renderUi(panel());

    expect(view.getAllByRole('button', { name: /تظليل/ })).toHaveLength(4);
    expect(view.getByRole('button', { name: 'تشغيل من هنا' })).toBeOnTheScreen();
    for (const label of ['حفظ', 'تكرار', 'ملاحظة', 'نسخ', 'مشاركة']) {
      expect(view.getByRole('button', { name: label })).toBeOnTheScreen();
    }
  });

  it('shows the action tiles in order, with no translation tile and no word chips', async () => {
    const view = await renderUi(panel({ onOpenTafsir: jest.fn() }), { locale: 'en' });

    const tileIds = ['play', 'tafsir', 'bookmark', 'repeat', 'note', 'copy', 'share'].map(
      (key) => `ayah-actions-panel-${key}`,
    );
    const shownTileIds = view
      .getAllByRole('button')
      .map((button) => button.props.testID as string | undefined)
      .filter((id): id is string => id !== undefined && tileIds.includes(id));

    expect(shownTileIds).toEqual(tileIds);
    expect(view.queryByTestId('ayah-actions-panel-translation')).toBeNull();
    expect(view.queryByRole('button', { name: 'Translation' })).toBeNull();
    expect(view.queryByTestId('ayah-actions-panel-words')).toBeNull();
  });

  it('keeps play and repeat disabled with a hint while audio is unavailable', async () => {
    const view = await renderUi(panel(), { locale: 'en' });

    for (const name of ['Play from here', 'Repeat']) {
      const tile = view.getByRole('button', { name });
      expect(tile.props.accessibilityState).toMatchObject({ disabled: true });
      expect(tile.props.accessibilityHint).toBe("Recitation isn't available yet");
    }
  });

  it('toggles the bookmark through the user.db repository', async () => {
    const { store } = openUserTestStore();
    const view = await renderUi(panel({ store }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Bookmark' }));
    expect(listBookmarks(store).map((bookmark) => [bookmark.verseId, bookmark.kind])).toEqual([[2, 'verse']]);
    expect(view.getByRole('button', { name: 'Bookmarked' }).props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.press(view.getByRole('button', { name: 'Bookmarked' }));
    expect(listBookmarks(store)).toEqual([]);
    expect(view.getByRole('button', { name: 'Bookmark' }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it('sets a highlight colour and clears it when chosen again', async () => {
    const { store } = openUserTestStore();
    const view = await renderUi(panel({ store }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Green highlight' }));
    expect(getHighlights([2], store).map((highlight) => highlight.color)).toEqual(['green']);
    expect(view.getByRole('button', { name: 'Green highlight' }).props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(view.getByRole('button', { name: 'Blue highlight' }));
    expect(getHighlights([2], store).map((highlight) => highlight.color)).toEqual(['blue']);

    await fireEvent.press(view.getByRole('button', { name: 'Blue highlight' }));
    expect(getHighlights([2], store)).toEqual([]);
    expect(view.getByRole('button', { name: 'Blue highlight' }).props.accessibilityState).toEqual({ selected: false });
  });

  it('copies the exact ayah bytes with its marker and reference', async () => {
    const view = await renderUi(panel(), { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Copy' }));
    });

    const expected = `${AYAH_1_2} ﴿٢﴾\n${REFERENCE}`;
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expected);
    const copied = jest.mocked(Clipboard.setStringAsync).mock.calls[0]?.[0] ?? '';
    const encoder = new TextEncoder();
    expect([...encoder.encode(copied)]).toEqual([...encoder.encode(expected)]);
    expect(view.getByTestId('ayah-actions-panel-copied')).toHaveTextContent('Ayah copied');
    expect(flatStyle(view.getByTestId('ayah-actions-panel-copied').props.style)).toMatchObject({
      color: themes.light.colors.inkMuted,
      textAlign: 'center',
    });
  });

  it('shares the same text through the native share sheet', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const view = await renderUi(panel(), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Share' }));
    await shareOnAndroid(async () => {
      await act(async () => {
        fireEvent.press(view.getByTestId('ayah-actions-panel-share-choice-text', SHOWN));
      });
    });

    expect(share).toHaveBeenCalledWith({ message: `${AYAH_1_2} ﴿٢﴾\n${REFERENCE}` });
  });

  it('asks how to share before sharing anything', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const view = await renderUi(panel(), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Share' }));

    expect(view.getByTestId('ayah-actions-panel-share-choice-image', SHOWN)).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-actions-panel-share-choice-tafsir', SHOWN)).toBeNull();
    expect(share).not.toHaveBeenCalled();
  });

  it('shares the ayah and the installed selected tafsir after the choice sheet closes', async () => {
    const db = (await openReaderTestContent()).executor;
    db.run(
      `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor, name, name_ar)
       VALUES (16, 'tafsirs', 1, 'sha', 0, NULL, 'Al-Muyassar', 'التفسير الميسر')`,
    );
    db.run(
      `INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html)
       VALUES (16, 1, 2, 2, '<p>الحمد لله رب العالمين</p>')`,
    );
    mockContentExecutor.current = db;
    useReaderSettings.setState({ tafsirChosen: true, tafsirId: 16 });
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const view = await renderUi(panel({ verseKey: '1:2' }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Share' }));
    expect(view.getByText('Share with tafsir', SHOWN)).toBeOnTheScreen();
    expect(view.getByText('Al-Muyassar', SHOWN)).toBeOnTheScreen();
    await shareOnAndroid(async () => {
      await act(async () => {
        fireEvent.press(view.getByTestId('ayah-actions-panel-share-choice-tafsir', SHOWN));
      });
    });

    const message = share.mock.calls[0]?.[0]?.message ?? '';
    expect(message.startsWith(`${AYAH_1_2} ﴿٢﴾\n${REFERENCE}`)).toBe(true);
    expect(message).toContain('Al-Muyassar');
    expect(message).toContain('الحمد لله رب العالمين');
  });

  it('opens the image sheet for the ayah key when the image option is chosen', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const view = await renderUi(panel({ verseKey: '2:2' }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Share' }));
    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-actions-panel-share-choice-image', SHOWN));
    });

    // The image screen opens once the sheet has slid away.
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/ayah-share/[verseKey]', params: { verseKey: '2:2' } }));
    expect(share).not.toHaveBeenCalled();
  });

  it('closes the share choice without sharing when its close button is pressed', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const view = await renderUi(panel({ verseKey: '2:2' }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Share' }));
    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-actions-panel-share-choice-header-close', SHOWN));
    });

    expect(share).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('opens the note editor from the note tile', async () => {
    const { store } = openUserTestStore();
    const view = await renderUi(panel({ store }), { locale: 'en' });

    expect(view.queryByTestId('ayah-actions-panel-note-editor')).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Note' }));
    expect(view.getByTestId('ayah-actions-panel-note-editor')).toBeOnTheScreen();
  });

  it('lifts the sheet to full height when the note editor opens, and not when it closes', async () => {
    const { store } = openUserTestStore();
    const expand = jest.fn();
    const view = await renderUi(<InSheet expand={expand}>{panel({ store })}</InSheet>, { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: 'Note' }));
    expect(expand).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('ayah-actions-panel-note-editor')).toBeOnTheScreen();

    await fireEvent.press(view.getByRole('button', { name: 'Note' }));
    expect(expand).toHaveBeenCalledTimes(1);
    expect(view.queryByTestId('ayah-actions-panel-note-editor')).toBeNull();
  });

  it('shows the tafsir tile only when it can open', async () => {
    const onOpenTafsir = jest.fn();
    const withTafsir = await renderUi(panel({ onOpenTafsir }), { locale: 'en' });

    await fireEvent.press(withTafsir.getByRole('button', { name: 'Tafsir' }));
    expect(onOpenTafsir).toHaveBeenCalledTimes(1);

    const withoutTafsir = await renderUi(panel(), { locale: 'en' });
    expect(withoutTafsir.queryByRole('button', { name: 'Tafsir' })).toBeNull();
  });

  it('hides the khatma tile with no candidate', async () => {
    const view = await renderUi(panel(), { locale: 'en' });
    expect(view.queryByRole('button', { name: 'Khatma position' })).toBeNull();
  });

  it('marks the khatma position when a plan is active', async () => {
    const { store } = openUserTestStore();
    const plan = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({
        khatmaOptions: [{ markerVerseId: null, plan }],
        khatmaBoundsOverride: { pagesTotal: 604, startPage: 1 },
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Khatma position' }));
    expect(getKhatmaMarkerVerseId(plan.id, store)).toBe(50);
  });

  it('calls onKhatmaMarked with the mark result', async () => {
    const { store } = openUserTestStore();
    const plan = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const onKhatmaMarked = jest.fn();
    const view = await renderUi(
      panel({
        khatmaOptions: [{ markerVerseId: null, plan }],
        khatmaBoundsOverride: { pagesTotal: 604, startPage: 1 },
        onKhatmaMarked,
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Khatma position' }));
    expect(onKhatmaMarked).toHaveBeenCalledWith(expect.objectContaining({ logged: expect.any(Boolean) }));
  });

  it('shows the khatma tile selected on the marker ayah', async () => {
    const { store } = openUserTestStore();
    const plan = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({ khatmaOptions: [{ markerVerseId: 2, plan }], store, verseId: 2 }),
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: 'Khatma position' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it.each(['ar', 'en'] as const)('renders the khatma action under %s', async (locale) => {
    const { store } = openUserTestStore();
    const view = await renderUi(
      panel({ khatmaOptions: [{ markerVerseId: null, plan: createPlan({ durationDays: 30, startVerseId: 1 }, store) }], store }),
      { locale },
    );
    const label = locale === 'ar' ? 'موضع الختمة' : 'Khatma position';
    expect(view.getByRole('button', { name: label })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/AyahActionsPanel.tsx')).toEqual([]);
  });
});

describe('AyahActionsPanel khatma choice (ADR 0130 item 7)', () => {
  const khatmaBoundsOverride = { pagesTotal: 604, startPage: 1 };
  const khatmaTile = 'Khatma position';
  const chooserRow = (planId: string) => `ayah-actions-panel-khatma-sheet-row-${planId}`;

  it('marks the only candidate directly', async () => {
    const { store } = openUserTestStore();
    const plan = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({ khatmaBoundsOverride, khatmaOptions: [{ markerVerseId: null, plan }], page: 5, store, verseId: 50 }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: khatmaTile }));

    expect(view.queryByTestId('ayah-actions-panel-khatma-sheet')).toBeNull();
    expect(getKhatmaMarkerVerseId(plan.id, store)).toBe(50);
  });

  it('opens the chooser with two candidates, and logs only the khatma picked', async () => {
    const { store } = openUserTestStore();
    const first = createPlan({ durationDays: 30, name: 'First', startVerseId: 1 }, store);
    const second = createPlan({ durationDays: 30, name: 'Second', startVerseId: 1 }, store);
    const onKhatmaMarked = jest.fn();
    const view = await renderUi(
      panel({
        khatmaBoundsOverride,
        khatmaOptions: [
          { markerVerseId: null, plan: first },
          { markerVerseId: null, plan: second },
        ],
        onKhatmaMarked,
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: khatmaTile }));
    expect(view.getByTestId('ayah-actions-panel-khatma-sheet')).toBeOnTheScreen();
    expect(onKhatmaMarked).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId(chooserRow(second.id)));

    // The mark is made once the sheet has slid away.
    await waitFor(() => expect(view.queryByTestId('ayah-actions-panel-khatma-sheet')).toBeNull());
    expect(getKhatmaMarkerVerseId(second.id, store)).toBe(50);
    expect(getKhatmaMarkerVerseId(first.id, store)).toBeNull();
    expect(onKhatmaMarked).toHaveBeenCalledTimes(1);
  });

  it('marks nothing when the chooser is cancelled', async () => {
    const { store } = openUserTestStore();
    const first = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const second = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const onKhatmaMarked = jest.fn();
    const view = await renderUi(
      panel({
        khatmaBoundsOverride,
        khatmaOptions: [
          { markerVerseId: null, plan: first },
          { markerVerseId: null, plan: second },
        ],
        onKhatmaMarked,
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: khatmaTile }));
    await fireEvent.press(view.getByTestId('ayah-actions-panel-khatma-sheet-cancel'));

    await waitFor(() => expect(view.queryByTestId('ayah-actions-panel-khatma-sheet')).toBeNull());
    expect(getKhatmaMarkerVerseId(first.id, store)).toBeNull();
    expect(getKhatmaMarkerVerseId(second.id, store)).toBeNull();
    expect(onKhatmaMarked).not.toHaveBeenCalled();
  });

  it('marks the khatma the reader was opened from directly, without the chooser', async () => {
    const { store } = openUserTestStore();
    const first = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const second = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({
        khatmaBoundsOverride,
        khatmaOptions: [
          { markerVerseId: null, plan: first },
          { markerVerseId: null, plan: second },
        ],
        openedFromPlanId: second.id,
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: khatmaTile }));

    expect(view.queryByTestId('ayah-actions-panel-khatma-sheet')).toBeNull();
    expect(getKhatmaMarkerVerseId(second.id, store)).toBe(50);
    expect(getKhatmaMarkerVerseId(first.id, store)).toBeNull();
  });

  it('falls back to the chooser when the opened-from khatma does not contain the ayah', async () => {
    const { store } = openUserTestStore();
    const first = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const second = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({
        khatmaBoundsOverride,
        khatmaOptions: [
          { markerVerseId: null, plan: first },
          { markerVerseId: null, plan: second },
        ],
        openedFromPlanId: 'some-other-khatma',
        page: 5,
        store,
        verseId: 50,
      }),
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: khatmaTile }));

    expect(view.getByTestId('ayah-actions-panel-khatma-sheet')).toBeOnTheScreen();
  });

  it('selects the tile when the ayah is the marker of any candidate', async () => {
    const { store } = openUserTestStore();
    const first = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const second = createPlan({ durationDays: 30, startVerseId: 1 }, store);
    const view = await renderUi(
      panel({
        khatmaOptions: [
          { markerVerseId: 9, plan: first },
          { markerVerseId: 2, plan: second },
        ],
        store,
        verseId: 2,
      }),
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: khatmaTile }).props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('AyahActionsPanel play while recited', () => {
  afterEach(() => {
    usePlayerStore.getState().reset();
    jest.mocked(pause).mockClear();
    jest.mocked(playVerse).mockClear();
  });

  it('shows pause on the play tile while this ayah starts, and only for this ayah', async () => {
    usePlayerStore.setState({ startingTarget: { kind: 'verse', verseKey: '1:2' } });
    const own = await renderUi(panel({ verseKey: '1:2' }));
    expect(own.getByRole('button', { name: 'إيقاف مؤقت' })).toBeOnTheScreen();
    usePlayerStore.getState().reset();

    usePlayerStore.setState({ startingTarget: { kind: 'verse', verseKey: '1:3' } });
    const other = await renderUi(panel({ verseKey: '1:2' }));
    expect(other.getByRole('button', { name: 'تشغيل من هنا' })).toBeOnTheScreen();
    usePlayerStore.getState().reset();
  });

  it('shows pause on the play tile while this ayah is recited, and pauses from it', async () => {
    // verseId 2 is the panel's ayah (panel() below).
    usePlayerStore.setState({ activeVerseId: 2, status: 'playing' });
    const view = await renderUi(panel());

    fireEvent.press(view.getByRole('button', { name: 'إيقاف مؤقت' }));

    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('keeps the play label while another ayah is recited', async () => {
    usePlayerStore.setState({ activeVerseId: 3, status: 'playing' });
    const view = await renderUi(panel());

    expect(view.queryByRole('button', { name: 'إيقاف مؤقت' })).toBeNull();
  });

  it('draws the buffering ring on the play tile while this ayah starts, busy, and ignores taps', async () => {
    usePlayerStore.setState({ startingTarget: { kind: 'verse', verseKey: '1:2' } });
    const view = await renderUi(panel({ testID: 'panel', verseKey: '1:2' }));
    const tile = view.getByRole('button', { name: 'إيقاف مؤقت' });

    expect(view.getByTestId('panel-play-buffering', { includeHiddenElements: true })).toBeTruthy();
    expect(tile.props.accessibilityState).toMatchObject({ busy: true });
    fireEvent.press(tile);
    expect(pause).not.toHaveBeenCalled();
    expect(playVerse).not.toHaveBeenCalled();
  });

  it('draws no ring and no busy state on the play tile for another ayah that starts', async () => {
    usePlayerStore.setState({ startingTarget: { kind: 'verse', verseKey: '1:3' } });
    const view = await renderUi(panel({ testID: 'panel', verseKey: '1:2' }));
    const tile = view.getByRole('button', { name: 'تشغيل من هنا' });

    expect(view.queryByTestId('panel-play-buffering', { includeHiddenElements: true })).toBeNull();
    expect(tile.props.accessibilityState).not.toMatchObject({ busy: true });
  });

  it('shows the ring and pause in English while this ayah starts', async () => {
    usePlayerStore.setState({ startingTarget: { kind: 'verse', verseKey: '1:2' } });
    const view = await renderUi(panel({ testID: 'panel', verseKey: '1:2' }), { locale: 'en' });

    expect(view.getByRole('button', { name: 'Pause' }).props.accessibilityState).toMatchObject({ busy: true });
    expect(view.getByTestId('panel-play-buffering', { includeHiddenElements: true })).toBeTruthy();
  });

  it('still pauses from the play tile while this ayah is recited and loading', async () => {
    usePlayerStore.setState({ activeVerseId: 2, status: 'loading', startingTarget: { kind: 'verse', verseKey: '1:2' } });
    const view = await renderUi(panel({ verseKey: '1:2' }));

    fireEvent.press(view.getByRole('button', { name: 'إيقاف مؤقت' }));

    expect(pause).toHaveBeenCalledTimes(1);
  });
});
