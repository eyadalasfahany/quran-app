import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, useLocale, type Locale } from '@/core/i18n';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVerseRange } from '@/features/reader/data/verses';
import { UiText, V2ListGroup } from '@/shared/ui';

import { khatmaName } from '../khatma-name';
import { versePlace } from '../khatma-range';
import { KHATMA_TYPE_ICONS } from '../khatma-type-icons';
import type { KhatmaMarkOption } from '../mark-target';
import { KhatmaMarkRow } from './KhatmaMarkRow';
import { KhatmaSheet } from './KhatmaSheet';

/** «هود · الآية ٩٧» for the ayah being marked. */
function ayahPlace(executor: SqlExecutor | null, verseId: number, t: TFunction, locale: Locale): string {
  const verse = executor === null ? undefined : getVerseRange(executor, verseId, verseId)[0];
  const chapter = verse === undefined || executor === null ? undefined : getChapter(executor, verse.chapterId);
  if (verse === undefined || chapter === undefined) {
    return '';
  }
  return t('khatma.mark.place', {
    ayah: formatNumber(verse.verseNumber, locale),
    surah: chapterDisplayName(chapter, locale),
  });
}

/** The khatma chooser on a reader ayah (ADR 0130 item 7): one row per candidate khatma, then cancel. */
export function KhatmaMarkSheet({
  verseId,
  options,
  onPick,
  onClose,
  testID = 'khatma-mark-sheet',
}: {
  verseId: number;
  options: readonly KhatmaMarkOption[];
  onPick: (plan: KhatmaMarkOption['plan']) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  // Tests and the reader's own database may be unavailable; without content the places stay empty.
  const executor = useMemo(() => {
    try {
      return openContentDb().executor;
    } catch {
      return null;
    }
  }, []);

  return (
    <KhatmaSheet
      actions={({ close }) => (
        <Pressable
          accessibilityLabel={t('common.cancel')}
          accessibilityRole="button"
          onPress={close}
          style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}
          testID={`${testID}-cancel`}
        >
          <UiText variant="subhead" weight={500}>
            {t('common.cancel')}
          </UiText>
        </Pressable>
      )}
      note={ayahPlace(executor, verseId, t, locale)}
      onClose={onClose}
      testID={testID}
      title={t('khatma.mark.title')}
    >
      {({ closeThen }) => (
        <V2ListGroup testID={`${testID}-list`}>
          {options.map(({ markerVerseId, plan }) => (
            <KhatmaMarkRow
              icon={KHATMA_TYPE_ICONS[plan.type]}
              key={plan.id}
              onPress={() => closeThen(() => onPick(plan))}
              subtitle={
                markerVerseId === null || executor === null
                  ? t('khatma.mark.notStarted')
                  : t('khatma.mark.current', { place: versePlace(executor, markerVerseId, t, locale) })
              }
              testID={`${testID}-row-${plan.id}`}
              title={khatmaName(plan, t, locale)}
            />
          ))}
        </V2ListGroup>
      )}
    </KhatmaSheet>
  );
}
