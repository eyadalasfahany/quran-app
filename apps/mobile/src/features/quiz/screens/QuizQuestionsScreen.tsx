import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { BackButton } from '@/shared/ui/BackButton';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { positionOf } from '@/shared/ui/row-position';
import { SearchField } from '@/shared/ui/SearchField';
import { EmptyState } from '@/shared/ui/EmptyState';

import { QuizAnswerSheet } from '../components/QuizAnswerSheet';
import { QuizCategoryChips } from '../components/QuizCategoryChips';
import { QuizQuestionRow } from '../components/QuizQuestionRow';
import { useQuizQuestions } from '../data/hooks/useQuizQuestions';
import { matchesQuizQuery, normalizeQuizQuery } from '../data/search';

/**
 * «كل الأسئلة» (frame QuizQuestions): every question of the pack with its state (new, right, wrong), with search and the
 * category filters. A tap opens the question in its sheet: an unanswered one can be answered there (it counts toward the
 * totals and the medals, never the climb).
 */
export function QuizQuestionsScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const questions = useQuizQuestions();
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<{ open: boolean; key: string }>({ open: false, key: '' });

  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of questions) {
      if (!seen.has(item.categorySlug)) seen.set(item.categorySlug, item.categoryName);
    }
    return [...seen].map(([slug, name]) => ({ slug, name }));
  }, [questions]);

  const needle = normalizeQuizQuery(query);
  const items = useMemo(
    () =>
      questions.filter(
        (item) => (category === null || item.categorySlug === category) && matchesQuizQuery(item.textSearch, needle),
      ),
    [questions, category, needle],
  );
  const answered = questions.filter((item) => item.state !== 'new').length;

  const header = (
    <View style={{ gap: theme.space[4], paddingBottom: theme.space[4], paddingTop: theme.space[4] }}>
      <ScreenHeader
        hint={t('quiz.questions.summary', { answered: formatNumber(answered, locale), total: formatNumber(questions.length, locale) })}
        leading={<BackButton onPress={() => router.back()} />}
        title={t('quiz.questions.title')}
      />
      <SearchField onChangeText={setQuery} onSubmit={() => undefined} placeholder={t('quiz.questions.search')} testID="quiz-questions-search" value={query} />
      <QuizCategoryChips allLabel={t('quiz.questions.all')} categories={categories} onSelect={setCategory} selected={category} testID="quiz-questions-categories" />
    </View>
  );

  const empty = <EmptyState testID="quiz-questions-none" title={t('quiz.questions.none')} />;

  return (
    <Screen railInset={false} testID="quiz-questions-screen">
      <View style={{ alignSelf: 'center', flex: 1, maxWidth: WIDE_COLUMN_MAX_WIDTH, width: '100%' }} testID="quiz-questions-column">
        <FlashList
          contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingHorizontal: theme.space[5] }}
          data={items}
          keyExtractor={(item) => item.key}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={empty}
          ListHeaderComponent={header}
          renderItem={({ index, item }) => (
            <QuizQuestionRow
              categoryName={item.categoryName}
              difficulty={item.difficulty}
              onPress={() => setSheet({ key: item.key, open: true })}
              position={positionOf(index, items.length)}
              questionText={item.text}
              state={item.state}
              testID={`quiz-question-${item.key}`}
            />
          )}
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
