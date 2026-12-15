import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SheetFrame } from '@/features/reader/components/SheetFrame';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { useSheet } from '@/features/reader/components/sheet-context';
import { toLocalDateString } from '@/features/khatma/data/plan';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';
import { UiText, V2PillButton } from '@/shared/ui';

import { PagesLogStepper } from '../components/PagesLogStepper';
import { QuickAddChips } from '../components/QuickAddChips';
import { ReadingLogSheetHeader } from '../components/ReadingLogSheetHeader';
import { setDayPages, MUSHAF_PAGE_COUNT } from '../data/repository';
import { useReadingDays } from '../data/hooks';

/**
 * The «سجّل قراءتك» sheet (ADR 0118, amended; screens/frames/redesign-v2/ReadingLogSheetV2), opened from Home's reading card.
 * It sets today's total, not an addition, so the reader can correct it all day. Cancel closes without saving; save
 * writes the day and closes. Past days are not edited here.
 */
export function ReadingLogScreen() {
  return (
    <SheetHost testID="reading-log-sheet">
      <ReadingLogCard />
    </SheetHost>
  );
}

/** The sheet's content. It reads the sheet context, so it sits inside SheetHost; the screen above only hosts it. */
function ReadingLogCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const sheet = useSheet();
  const days = useReadingDays();
  const { goals } = useDailyGoals();
  const today = toLocalDateString(new Date());
  const savedToday = days.find((day) => day.date === today)?.pages ?? 0;
  // The draft is null until the reader changes the value, so the saved total shows once it has loaded.
  const [draft, setDraft] = useState<number | null>(null);
  const value = draft ?? savedToday;

  const change = (next: number) => setDraft(Math.min(MUSHAF_PAGE_COUNT, Math.max(0, next)));
  const close = () => sheet?.close();
  const save = () => {
    setDayPages({ date: today, pages: value, now: Date.now() });
    close();
  };

  return (
    <SheetFrame testID="reading-log-frame">
      <View style={{ flex: 1, gap: theme.space[4], paddingHorizontal: theme.space[5] }}>
        <ReadingLogSheetHeader cancelLabel={t('common.cancel')} onCancel={close} title={t('readingLog.title')} />
        <UiText align="center" tone="muted" variant="body">
          {t('readingLog.prompt')}
        </UiText>
        <PagesLogStepper
          onDecrease={() => change(value - 1)}
          onIncrease={() => change(value + 1)}
          value={value}
        />
        <QuickAddChips onAdd={(pages) => change(value + pages)} />
        <UiText align="center" style={{ marginHorizontal: theme.space[2] }} tone="muted" variant="caption">
          {`${t('readingStats.goalPerDay', { count: goals.pagesTarget, n: formatNumber(goals.pagesTarget, locale) })} · ${t('readingLog.note')}`}
        </UiText>
        <V2PillButton chevron={false} fullWidth label={t('readingLog.save')} onPress={save} testID="reading-log-save" />
      </View>
    </SheetFrame>
  );
}
