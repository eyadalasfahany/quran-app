import { router, type Href } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { formatDate, useLocale } from '@/core/i18n';
import { ContentColumn, HIDDEN_SCROLL_INDICATORS } from '@/core/layout';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { useHijriAdjustment } from '@/features/hijri/data/adjustment';
import { syncDailyReminder } from '@/features/notifications/reminder-service';
import { BackButton, Button, KeyboardAwareScrollView, Screen, UiText, V2ListGroup } from '@/shared/ui';

import { DailyWirdCard } from '../components/DailyWirdCard';
import { KhatmaDatePicker } from '../components/KhatmaDatePicker';
import { KhatmaFormRow } from '../components/KhatmaFormRow';
import { KhatmaNameField } from '../components/KhatmaNameField';
import { KhatmaPaceControl } from '../components/KhatmaPaceControl';
import { KhatmaRamadanButton } from '../components/KhatmaRamadanButton';
import { KhatmaRangeSheet } from '../components/KhatmaRangeSheet';
import { KhatmaRemindersSection } from '../components/KhatmaRemindersSection';
import { KhatmaTypePicker } from '../components/KhatmaTypePicker';
import { LiveKhatmaReminders } from '../components/LiveKhatmaReminders';
import {
  createPlan,
  dailyTarget,
  planProgress,
  toLocalDateString,
  updatePlan,
  usePlan,
  usePlanLogs,
} from '../data';
import { LAST_VERSE_ID, type KhatmaLog, type KhatmaPlan, type KhatmaType } from '../data/model';
import {
  changedFields,
  endDateOf,
  firstCountedDay,
  keyToDate,
  pagesLeftAtStartOfDay,
  pagesPerDayOf,
  shownDays,
  storedFromDays,
  storedFromEndDate,
  storedFromPagesPerDay,
  type PaceMode,
} from '../khatma-form';
import { khatmaName } from '../khatma-name';
import { rangeLabel, versePlace, type KhatmaRange } from '../khatma-range';
import { nextRamadan } from '../ramadan';
import { type KhatmaReminderDraft, saveKhatmaReminders } from '../reminders/repository';
import { resyncKhatmaReminders } from '../reminders/resync';
import { resolvePlanBounds } from '../plan-bounds';
import { resolveWirdRange } from '../wird-range';

const KHATMA_LIST = '/khatma' as Href;
const DEFAULT_DURATION_DAYS = 30;

/**
 * Starts a khatma (no planId) or edits an active one (screens/, #KhatmaForm, #KhatmaRangeSheet). An edit with a missing
 * or finished plan shows the header only. The form mounts once the plan has loaded, so its state starts from it.
 */
export function KhatmaFormScreen({ planId, testID = 'screen-khatma-form' }: { planId?: string; testID?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { ready } = useContentDb();
  const planQuery = usePlan(planId ?? '');
  const logsQuery = usePlanLogs(planId);
  const plan = planId === undefined ? null : (planQuery.data[0] ?? null);
  const editable = planId === undefined || (plan !== null && plan.status === 'active');

  return (
    <Screen testID={testID} topInset={false}>
      <ContentColumn gutter={theme.space[4]} testID={`${testID}-column`}>
        {editable ? (
          <KhatmaFormBody key={plan?.id ?? 'new'} logs={logsQuery.data} plan={plan} ready={ready} testID={testID} />
        ) : (
          <View style={{ paddingTop: insets.top + theme.space[4] }}>
            <KhatmaFormHeader editing testID={testID} />
          </View>
        )}
      </ContentColumn>
    </Screen>
  );
}

function KhatmaFormHeader({ editing, testID }: { editing: boolean; testID: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
      <BackButton onPress={() => goBackOr(KHATMA_LIST)} testID={`${testID}-back`} />
      <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 26, lineHeight: 36 }} variant="displayMd">
        {editing ? t('khatma.form.editTitle') : t('khatma.form.newTitle')}
      </UiText>
    </View>
  );
}

function KhatmaFormBody({
  plan,
  logs,
  ready,
  testID,
}: {
  plan: KhatmaPlan | null;
  logs: readonly KhatmaLog[];
  ready: boolean;
  testID: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [hijriAdjust] = useHijriAdjustment();
  const today = toLocalDateString(new Date());
  const executor = useMemo(() => {
    if (!ready) {
      return null;
    }
    try {
      return openContentDb().executor;
    } catch {
      return null;
    }
  }, [ready]);

  const [type, setType] = useState<KhatmaType>(plan?.type ?? 'tilawah');
  const [name, setName] = useState(plan?.name ?? '');
  const [range, setRange] = useState<KhatmaRange>({
    endVerseId: plan?.endVerseId ?? LAST_VERSE_ID,
    startVerseId: plan?.startVerseId ?? 1,
  });
  const [startDate, setStartDate] = useState(plan?.startDate ?? today);
  // The one stored value: the duration in days from the plan's start date (ADR 0130 item 4).
  const [stored, setStored] = useState<number>(plan?.durationDays ?? DEFAULT_DURATION_DAYS);
  const [mode, setMode] = useState<PaceMode>('days');
  const [pagesPerDay, setPagesPerDay] = useState(1);
  // A new khatma keeps its reminders here until it has an id; an existing one saves each change at once.
  const [reminders, setReminders] = useState<KhatmaReminderDraft[]>([]);
  const [picker, setPicker] = useState<'start' | 'end' | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State updates are async; a ref stops a second tap before the first save has rendered.
  const submitting = useRef(false);

  const locked = plan !== null && logs.length > 0;
  const pagesTotal = useMemo(() => {
    if (executor === null) {
      return 0;
    }
    return resolvePlanBounds(executor, range.startVerseId, range.endVerseId)?.pagesTotal ?? 0;
  }, [executor, range]);
  const pagesLeft = pagesLeftAtStartOfDay(pagesTotal, logs, today);
  const days = shownDays(stored, startDate, today);
  const endDate = endDateOf(stored, startDate);
  const firstDay = firstCountedDay(startDate, today);
  const pacePagesPerDay = mode === 'pages' ? pagesPerDay : pagesPerDayOf(stored, startDate, today, pagesLeft);

  const rangeText = executor === null ? '' : rangeLabel(executor, range, t, locale);
  const startText = startDate === today ? t('khatma.form.today') : formatDate(keyToDate(startDate).getTime(), locale);
  const autoName = khatmaName({ durationDays: stored, name: null }, t, locale);

  const ramadan = useMemo(() => nextRamadan(keyToDate(today), hijriAdjust), [hijriAdjust, today]);

  const preview = useMemo(() => {
    if (executor === null) {
      return { pagesPerDay: 0, range: null };
    }
    const target =
      startDate > today
        ? dailyTarget(pagesTotal, stored)
        : planProgress({ durationDays: stored, startDate }, logs, today, pagesTotal).todayTarget;
    const bounds = resolvePlanBounds(executor, range.startVerseId, range.endVerseId);
    if (target === 0 || bounds === null) {
      return { pagesPerDay: target, range: null };
    }
    const wird = resolveWirdRange(executor, {
      endPage: bounds.endPage,
      endVerseId: range.endVerseId,
      logs,
      startPage: bounds.startPage,
      startVerseId: range.startVerseId,
      today,
      todayTarget: target,
    });
    if (wird === null) {
      return { pagesPerDay: target, range: null };
    }
    return {
      pagesPerDay: target,
      range: {
        ayahCount: wird.ayahCount,
        from: versePlace(executor, wird.from.id, t, locale),
        to: versePlace(executor, wird.to.id, t, locale),
      },
    };
  }, [executor, logs, pagesTotal, range, startDate, stored, t, locale, today]);

  const changeMode = (next: PaceMode) => {
    if (next === 'pages') {
      setPagesPerDay(Math.max(1, pagesPerDayOf(stored, startDate, today, pagesLeft)));
    }
    setPicker(null);
    setMode(next);
  };

  // The value the reader chose stays: the end date in end-date mode, the days left otherwise.
  const changeStartDate = (next: string) => {
    setStored(mode === 'endDate' ? storedFromEndDate(endDate, next, today) : storedFromDays(days, next, today));
    setStartDate(next);
  };

  // In pages mode the pages a day stay, so another range takes another number of days.
  const changeRange = (next: KhatmaRange) => {
    if (mode === 'pages' && executor !== null) {
      const nextTotal = resolvePlanBounds(executor, next.startVerseId, next.endVerseId)?.pagesTotal ?? 0;
      const nextPages = Math.min(pagesPerDay, Math.max(1, nextTotal));
      setPagesPerDay(nextPages);
      setStored(storedFromPagesPerDay(nextPages, startDate, today, pagesLeftAtStartOfDay(nextTotal, logs, today)));
    }
    setRange(next);
  };

  const applyRamadan = () => {
    if (ramadan === null) {
      return;
    }
    setStartDate(ramadan.startDate);
    setMode('days');
    setStored(storedFromDays(ramadan.days, ramadan.startDate, today));
    if (name.trim() === '') {
      setName(t('khatma.form.ramadanName'));
    }
  };

  const submit = () => {
    if (submitting.current || !ready) {
      return;
    }
    submitting.current = true;
    setSaving(true);
    setSaveFailed(false);
    const trimmed = name.trim() === '' ? null : name.trim();
    try {
      if (plan === null) {
        const created = createPlan({
          durationDays: stored,
          endVerseId: range.endVerseId,
          name: trimmed,
          startDate,
          startVerseId: range.startVerseId,
          type,
        });
        saveKhatmaReminders(created.id, reminders);
        void syncDailyReminder();
        void resyncKhatmaReminders();
        router.replace(`/khatma/${created.id}` as Href);
        return;
      }
      const patch = changedFields(plan, {
        durationDays: stored,
        endVerseId: range.endVerseId,
        name: trimmed,
        startDate,
        startVerseId: range.startVerseId,
        type,
      });
      if (Object.keys(patch).length > 0) {
        updatePlan(plan.id, patch);
      }
      void syncDailyReminder();
      void resyncKhatmaReminders();
      goBackOr(KHATMA_LIST);
    } catch {
      submitting.current = false;
      setSaving(false);
      setSaveFailed(true);
    }
  };

  return (
    <KeyboardAwareScrollView
      {...HIDDEN_SCROLL_INDICATORS}
      contentContainerStyle={{
        gap: theme.space[4],
        paddingBottom: insets.bottom + theme.space[4],
        paddingTop: insets.top + theme.space[4],
      }}
      style={{ flex: 1 }}
      testID={`${testID}-scroll`}
    >
      <KhatmaFormHeader editing={plan !== null} testID={testID} />

      <View style={{ gap: theme.space[2] }}>
        <UiText accessibilityRole="header" tone="muted" variant="subhead" weight={600}>
          {t('khatma.form.type')}
        </UiText>
        <KhatmaTypePicker onChange={setType} value={type} />
      </View>

      <View style={{ gap: theme.space[2] }}>
        <UiText accessibilityRole="header" tone="muted" variant="subhead" weight={600}>
          {t('khatma.form.name')}
        </UiText>
        <KhatmaNameField onChangeText={setName} placeholder={autoName} value={name} />
      </View>

      <View style={{ gap: theme.space[2] }}>
        <UiText accessibilityRole="header" tone="muted" variant="subhead" weight={600}>
          {t('khatma.form.plan')}
        </UiText>
        <V2ListGroup>
          <KhatmaFormRow
            disabled={locked}
            label={t('khatma.form.range')}
            onPress={() => setRangeOpen(true)}
            testID={`${testID}-range`}
            value={rangeText}
          />
          <KhatmaFormRow
            disabled={locked}
            label={t('khatma.form.startDate')}
            onPress={() => setPicker('start')}
            testID={`${testID}-start-date`}
            value={startText}
          />
        </V2ListGroup>
        {locked ? (
          <UiText tone="muted" variant="caption">
            {t('khatma.form.locked')}
          </UiText>
        ) : null}
        {picker === 'start' && !locked ? (
          <KhatmaDatePicker
            minimumDate={keyToDate(today)}
            onClose={() => setPicker(null)}
            onPick={(date) => {
              changeStartDate(toLocalDateString(date));
              setPicker(null);
            }}
            testID={`${testID}-start-picker`}
            value={keyToDate(startDate)}
          />
        ) : null}
      </View>

      <KhatmaPaceControl
        days={days}
        endDate={endDate}
        maxPagesPerDay={pagesLeft}
        mode={mode}
        onDaysChange={(next) => setStored(storedFromDays(next, startDate, today))}
        onEndDatePress={() => setPicker('end')}
        onModeChange={changeMode}
        onPagesPerDayChange={(next) => {
          setPagesPerDay(next);
          setStored(storedFromPagesPerDay(next, startDate, today, pagesLeft));
        }}
        pagesPerDay={pacePagesPerDay}
        testID={`${testID}-pace`}
      />
      {picker === 'end' && mode === 'endDate' ? (
        <KhatmaDatePicker
          minimumDate={keyToDate(firstDay)}
          onClose={() => setPicker(null)}
          onPick={(date) => {
            setStored(storedFromEndDate(toLocalDateString(date), startDate, today));
            setPicker(null);
          }}
          testID={`${testID}-end-picker`}
          value={keyToDate(endDate)}
        />
      ) : null}

      {locked || ramadan === null ? null : <KhatmaRamadanButton onPress={applyRamadan} testID={`${testID}-ramadan`} />}

      <DailyWirdCard pagesPerDay={preview.pagesPerDay} range={preview.range} />

      {plan === null ? (
        <KhatmaRemindersSection onChange={setReminders} value={reminders} />
      ) : (
        <LiveKhatmaReminders planId={plan.id} />
      )}

      {saveFailed ? (
        <UiText accessibilityLiveRegion="polite" tone="danger" variant="subhead">
          {t('khatma.form.saveError')}
        </UiText>
      ) : null}
      <Button
        disabled={!ready || saving}
        label={plan === null ? t('khatma.form.start') : t('khatma.form.save')}
        onPress={submit}
        stretch
        testID={`${testID}-submit`}
        variant="primary"
      />

      {rangeOpen ? (
        <KhatmaRangeSheet
          onClose={() => setRangeOpen(false)}
          onDone={(next) => {
            changeRange(next);
            setRangeOpen(false);
          }}
          value={range}
        />
      ) : null}
    </KeyboardAwareScrollView>
  );
}
