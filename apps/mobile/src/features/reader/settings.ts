import { tajweedColorNames, type TajweedColorName } from '@quran/design-tokens';
import { create } from 'zustand';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { clearManifestEtag } from '@/core/sync/manifest-etag';
import { readSavedSelectionIds, writeSavedSelectionIds } from '@/core/sync/selection';
import type { ReaderMode } from './anchor/reading-anchor';
import type { MushafKey } from './mushafs';
import {
  clampFontScale,
  clampMushafZoom,
  readReaderSettings,
  resourceChoiceChanged,
  writeReaderSettings,
  type LoadedReaderSettings,
  type MushafPageTurn,
  type ReaderChoice,
} from './settings-model';

export type { ReaderSettings } from './settings-model';

type ReaderSettingsStore = LoadedReaderSettings & {
  setMode: (mode: ReaderMode) => void;
  setFontScale: (fontScale: number) => void;
  setMushafZoom: (mushafZoom: number) => void;
  setMushafPageTurn: (mushafPageTurn: MushafPageTurn) => void;
  setMushaf: (mushaf: MushafKey) => void;
  setTajweed: (tajweed: boolean) => void;
  setTajweedColourShown: (colour: TajweedColorName, shown: boolean) => void;
  setTafsirId: (tafsirId: number | null) => void;
};

function choiceOf(settings: LoadedReaderSettings): ReaderChoice {
  return {
    tafsirChosen: settings.tafsirChosen,
    tafsirId: settings.tafsirId,
  };
}

function openExecutor(): SqlExecutor | null {
  try {
    return openContentDb().executor;
  } catch {
    return null;
  }
}

export function rewriteSavedSelection(saved: readonly number[], previous: ReaderChoice, next: ReaderChoice): number[] {
  const drop = new Set<number>();
  if (previous.tafsirChosen && previous.tafsirId !== null) {
    drop.add(previous.tafsirId);
  }

  const ids = saved.filter((id) => !drop.has(id));
  if (next.tafsirChosen && next.tafsirId !== null && !ids.includes(next.tafsirId)) {
    ids.push(next.tafsirId);
  }
  return ids;
}

export function persistResourceChoice(previous: ReaderChoice, next: ReaderChoice, db: SqlExecutor | null): void {
  if (!resourceChoiceChanged(previous, next)) {
    return;
  }
  const saved = readSavedSelectionIds();
  if (saved !== undefined) {
    writeSavedSelectionIds(rewriteSavedSelection(saved, previous, next));
  }
  if (db !== null) {
    clearManifestEtag(db);
  }
}

function commit(current: LoadedReaderSettings, next: LoadedReaderSettings): void {
  const saved = { ...next, fontScale: clampFontScale(next.fontScale), mushafZoom: clampMushafZoom(next.mushafZoom) };
  writeReaderSettings(saved);
  if (resourceChoiceChanged(choiceOf(current), choiceOf(saved))) {
    persistResourceChoice(choiceOf(current), choiceOf(saved), openExecutor());
  }
  useReaderSettings.setState(saved);
}

export const useReaderSettings = create<ReaderSettingsStore>(() => ({
  ...readReaderSettings(),
  setMode: (mode) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), mode });
  },
  setFontScale: (fontScale) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), fontScale });
  },
  setMushafZoom: (mushafZoom) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), mushafZoom });
  },
  setMushafPageTurn: (mushafPageTurn) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), mushafPageTurn });
  },
  setMushaf: (mushaf) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), mushaf });
  },
  setTajweed: (tajweed) => {
    commit(useReaderSettings.getState(), { ...useReaderSettings.getState(), tajweed });
  },
  setTajweedColourShown: (colour, shown) => {
    const current = useReaderSettings.getState();
    const hidden = new Set<TajweedColorName>(current.tajweedHidden);
    if (shown) {
      hidden.delete(colour);
    } else {
      hidden.add(colour);
    }
    commit(current, { ...current, tajweedHidden: tajweedColorNames.filter((name) => hidden.has(name)) });
  },
  setTafsirId: (tafsirId) => {
    const current = useReaderSettings.getState();
    commit(current, { ...current, tafsirId, tafsirChosen: true });
  },
}));

export function resetReaderSettingsStore(): void {
  useReaderSettings.setState(readReaderSettings());
}
