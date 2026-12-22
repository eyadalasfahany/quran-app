import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, useLocale } from '@/core/i18n';
import { chapterDisplayName, listChapters } from '@/features/reader/data/chapters';
import { Button, SegmentedControl, UiText, V2ListGroup } from '@/shared/ui';

import { LAST_VERSE_ID } from '../data/model';
import { resolvePlanBounds } from '../plan-bounds';
import { isWholeMushaf, rangeUnits, unitRange, versePlace, type KhatmaRange, type RangeUnit } from '../khatma-range';

import { KhatmaFormRow } from './KhatmaFormRow';
import { KhatmaRangeChoiceList, type RangeChoice } from './KhatmaRangeChoiceList';
import { KhatmaSheet } from './KhatmaSheet';

type RangeMode = 'whole' | RangeUnit;
type Draft = { mode: RangeMode; from: number; to: number };
type Picking = 'from' | 'to';

const JUZ_COUNT = 30;
const SURAH_COUNT = 114;

/**
 * What the sheet opens on. A range that is not whole juz or surahs (an older khatma started mid-surah) opens on
 * «كاملًا» and keeps its own value unless Done is pressed after a change.
 */
function initialDraft(executor: SqlExecutor | null, value: KhatmaRange): Draft {
  if (executor === null || isWholeMushaf(value)) {
    return { mode: 'whole', from: 1, to: JUZ_COUNT };
  }
  const juz = rangeUnits(executor, 'juz', value);
  if (juz !== null) {
    return { mode: 'juz', ...juz };
  }
  const surah = rangeUnits(executor, 'surah', value);
  if (surah !== null) {
    return { mode: 'surah', ...surah };
  }
  return { mode: 'whole', from: 1, to: JUZ_COUNT };
}

function defaultsFor(mode: RangeMode): Draft {
  return { mode, from: 1, to: mode === 'surah' ? SURAH_COUNT : JUZ_COUNT };
}

/**
 * «ما تقرؤه» (screens/, #KhatmaRangeSheet): the whole mushaf, some juz or some surahs. From and to can never cross:
 * a later from moves to up to it, and an earlier to moves from down to it.
 */
export function KhatmaRangeSheet({
  value,
  onDone,
  onClose,
}: {
  value: KhatmaRange;
  onDone: (range: KhatmaRange) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const executor = useMemo(() => {
    try {
      return openContentDb().executor;
    } catch {
      return null;
    }
  }, []);

  const [draft, setDraft] = useState<Draft>(() => initialDraft(executor, value));
  const [touched, setTouched] = useState(false);
  const [picking, setPicking] = useState<Picking | null>(null);

  const juzItems: RangeChoice[] = useMemo(
    () =>
      Array.from({ length: JUZ_COUNT }, (_, index) => ({
        id: index + 1,
        label: t('khatma.range.juz', { number: formatNumber(index + 1, locale) }),
      })),
    [locale, t],
  );
  const surahItems: RangeChoice[] = useMemo(
    () =>
      executor === null
        ? []
        : listChapters(executor).map((chapter) => ({ id: chapter.id, label: chapterDisplayName(chapter, locale) })),
    [executor, locale],
  );
  const items = draft.mode === 'juz' ? juzItems : surahItems;
  const labelOf = (id: number) => items.find((item) => item.id === id)?.label ?? '';

  const draftRange: KhatmaRange = useMemo(() => {
    if (draft.mode === 'whole' || executor === null) {
      return { startVerseId: 1, endVerseId: LAST_VERSE_ID };
    }
    return unitRange(executor, draft.mode, draft.from, draft.to) ?? value;
  }, [draft, executor, value]);

  const summary = useMemo(() => {
    if (executor === null) {
      return '';
    }
    const bounds = resolvePlanBounds(executor, draftRange.startVerseId, draftRange.endVerseId);
    const pages = bounds?.pagesTotal ?? 0;
    return t('khatma.range.summary', {
      pages: t('khatma.pagesPerDay', { count: pages, formatted: formatNumber(pages, locale) }),
      range: t('khatma.wirdRange', {
        from: versePlace(executor, draftRange.startVerseId, t, locale),
        to: versePlace(executor, draftRange.endVerseId, t, locale),
      }),
    });
  }, [draftRange, executor, locale, t]);

  const selectMode = (mode: RangeMode) => {
    if (mode === draft.mode) {
      return;
    }
    setTouched(true);
    setPicking(null);
    setDraft(defaultsFor(mode));
  };

  // The list is long, so the sheet rises to full for it.
  const pickFrom = (side: Picking, expand: () => void) => {
    setPicking(side);
    expand();
  };

  const pick = (id: number) => {
    setTouched(true);
    setDraft((previous) =>
      picking === 'from'
        ? { ...previous, from: id, to: Math.max(previous.to, id) }
        : { ...previous, from: Math.min(previous.from, id), to: id },
    );
    setPicking(null);
  };

  return (
    <KhatmaSheet
      actions={({ close, closeThen }) => (
        <>
          <Button
            label={t('khatma.range.done')}
            onPress={() => closeThen(() => onDone(touched ? draftRange : value))}
            stretch
            testID="khatma-range-done"
            variant="primary"
          />
          <Button label={t('common.cancel')} onPress={close} stretch testID="khatma-range-cancel" variant="ghost" />
        </>
      )}
      onClose={onClose}
      testID="khatma-range-sheet"
      title={t('khatma.range.title')}
    >
      {({ expand }) => (
        <>
          <SegmentedControl<RangeMode>
            label={t('khatma.range.title')}
            onChange={selectMode}
            options={[
              { key: 'whole', label: t('khatma.range.modeWhole') },
              { key: 'juz', label: t('khatma.range.modeJuz') },
              { key: 'surah', label: t('khatma.range.modeSurah') },
            ]}
            testID="khatma-range-mode"
            value={draft.mode}
          />
          {draft.mode === 'whole' ? null : picking === null ? (
            <V2ListGroup>
              <KhatmaFormRow
                label={t('khatma.range.from')}
                onPress={() => pickFrom('from', expand)}
                testID="khatma-range-from"
                value={labelOf(draft.from)}
              />
              <KhatmaFormRow
                label={t('khatma.range.to')}
                onPress={() => pickFrom('to', expand)}
                testID="khatma-range-to"
                value={labelOf(draft.to)}
              />
            </V2ListGroup>
          ) : (
            <KhatmaRangeChoiceList
              items={items}
              onPick={pick}
              selected={picking === 'from' ? draft.from : draft.to}
              testID="khatma-range-choices"
            />
          )}
          <UiText align="center" tone="muted" variant="caption">
            {summary}
          </UiText>
        </>
      )}
    </KhatmaSheet>
  );
}
