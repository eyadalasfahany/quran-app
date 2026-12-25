import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { localDateKey } from '@/features/rewards/data/activity-repository';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { BackButton } from '@/shared/ui/BackButton';
import { Chip } from '@/shared/ui/Chip';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { SearchField } from '@/shared/ui/SearchField';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';

import { QuizAnswerRow } from '../components/QuizAnswerRow';
import { QuizAnswerSheet } from '../components/QuizAnswerSheet';
import { QuizCategoryChips } from '../components/QuizCategoryChips';
import { answerDayLabel } from '../data/day-label';
import { answerListItems, type StatusFilter } from '../data/answer-list';
import { useAnsweredQuestions } from '../data/hooks/useAnsweredQuestions';
import { useQuizHistory } from '../data/hooks/useQuizHistory';
import { useQuizQuestions } from '../data/hooks/useQuizQuestions';
import { useQuizTotals } from '../data/hooks/useQuizTotals';
import { normalizeQuizQuery } from '../data/search';
import { quizHref } from '../routes';

/**
 * «إجاباتي السابقة» (frame QuizAnswers): every question answered, with the reader's answer and the right one, grouped by day,
 * with search, the right and wrong filter and the categories. A row opens its answer sheet. Empty: QuizAnswersEmpty.
 */
export function QuizAnswersScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const history = useQuizHistory();
  const totals = useQuizTotals();
  const questions = useQuizQuestions();
  const answered = useAnsweredQuestions();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<{ open: boolean; key: string }>({ open: false, key: '' });

  const summaries = useMemo(() => new Map(questions.map((item) => [item.key, item])), [questions]);
  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of questions) {
      if (!seen.has(item.categorySlug)) seen.set(item.categorySlug, item.categoryName);
    }
    return [...seen].map(([slug, name]) => ({ slug, name }));
  }, [questions]);

  // The day the screen was opened: «اليوم» and «أمس» are read against it.
  const [now] = useState(() => Date.now());
  const items = useMemo(
    () =>
      answerListItems({
        category,
        dayKey: localDateKey,
        dayLabel: (answeredAt) => answerDayLabel(t, answeredAt, now, locale),
        history,
        questions: answered,
        query: normalizeQuizQuery(query),
        status,
        summaries,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, answered, summaries, status, category, query, locale, t],
  );

  const summary = t('quiz.answers.summary', {
    questions: t('quiz.count.questions', { count: totals.answered, formatted: formatNumber(totals.answered, locale) }),
    right: formatNumber(totals.right, locale),
    wrong: formatNumber(totals.wrong, locale),
  });
  const open = (key: string) => setSheet({ key, open: true });

  const nothingYet = history.length === 0;
  const header = (
    <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
      <ScreenHeader leading={<BackButton onPress={() => goBackOr(quizHref.home)} />} hint={nothingYet ? undefined : summary} title={t('quiz.answers.title')} />
      {nothingYet ? null : (
        <>
          <SearchField onChangeText={setQuery} onSubmit={() => undefined} placeholder={t('quiz.answers.search')} testID="quiz-answers-search" value={query} />
          <QuizCategoryChips
            allLabel={t('quiz.answers.filter.all')}
            allSelected={status === 'all' && category === null}
            categories={categories}
            extra={(['right', 'wrong'] as const).map((value) => (
              <Chip
                key={value}
                label={t(`quiz.answers.filter.${value}`)}
                onPress={() => setStatus(status === value ? 'all' : value)}
                selected={status === value}
                testID={`quiz-answers-${value}`}
              />
            ))}
            onSelect={(slug) => setCategory(slug === category ? null : slug)}
            onSelectAll={() => {
              setStatus('all');
              setCategory(null);
            }}
            selected={category}
            testID="quiz-answers"
          />
        </>
      )}
    </View>
  );

  const empty = nothingYet ? (
    <View style={{ paddingTop: 120 }}>
    <EmptyState
      action={{ label: t('quiz.answers.empty.action'), onPress: () => router.push(quizHref.play) }}
      body={t('quiz.answers.empty.body')}
      icon={{ ios: 'clock', android: 'schedule' }}
      testID="quiz-answers-empty"
      title={t('quiz.answers.empty.title')}
    />
    </View>
  ) : (
    <View style={{ paddingTop: theme.space[6] }}>
      <EmptyState testID="quiz-answers-none" title={t('quiz.questions.none')} />
    </View>
  );

  return (
    <Screen railInset={false} testID="quiz-answers-screen">
      <View style={{ alignSelf: 'center', flex: 1, maxWidth: WIDE_COLUMN_MAX_WIDTH, width: '100%' }} testID="quiz-answers-column">
          <FlashList
            contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingHorizontal: theme.space[5] }}
            data={items}
            getItemType={(item) => item.kind}
            keyExtractor={(item) => item.key}
            keyboardShouldPersistTaps="handled"
          ListEmptyComponent={empty}
          ListHeaderComponent={header}
            renderItem={({ item }) =>
              item.kind === 'header' ? (
                <View style={{ paddingBottom: theme.space[3], paddingTop: theme.space[6] }}>
                  <V2GroupTitle title={item.label} tone="green" />
                </View>
              ) : (
                <QuizAnswerRow
                  correct={item.correct}
                  onPress={() => open(item.questionKey)}
                  position={item.position}
                  questionText={item.questionText}
                  rightAnswer={item.rightAnswer}
                  testID={`quiz-answer-${item.questionKey}`}
                  yourAnswer={item.yourAnswer}
                />
              )
            }
            scrollsToTop={false}
            showsVerticalScrollIndicator={false}
          />
      </View>
      <QuizAnswerSheet
        key={sheet.key}
        onClose={() => setSheet((current) => ({ ...current, open: false }))}
        questionKey={sheet.key}
        visible={sheet.open}
      />
    </Screen>
  );
}

