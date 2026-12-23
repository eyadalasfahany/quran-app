import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH, useIsShortWindow } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTheme } from '@/core/theme';
import { badgeGoal, badgeTitle, countLabel, progressLabel } from '@/features/rewards/badge-copy';
import { NearestBadgeRow } from '@/features/rewards/components/NearestBadgeRow';
import { useRewards } from '@/features/rewards/state/rewards-store';
import { BackButton } from '@/shared/ui/BackButton';
import type { IconName } from '@/shared/ui/Icon';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import { CurrentRunCard } from '../components/CurrentRunCard';
import { KnowledgeLevelCard } from '../components/KnowledgeLevelCard';
import { QuizDownloadState } from '../components/QuizDownloadState';
import { useClimb } from '../data/hooks/useClimb';
import { useQuizDownload } from '../data/hooks/useQuizDownload';
import { useQuizQuestions } from '../data/hooks/useQuizQuestions';
import { useQuizTotals } from '../data/hooks/useQuizTotals';
import { nearestQuizBadges } from '../data/nearest-medals';
import { quizBadgeHref, quizHref } from '../routes';

const ANSWERS_ICON: IconName = { ios: 'clock', android: 'schedule' };
const QUESTIONS_ICON: IconName = { ios: 'list.bullet', android: 'format_list_bulleted' };

/**
 * «اختبر معلوماتك» (frame QuizHome): the knowledge level, the current climb, the two lists and the nearest medals. Without the
 * pack it shows the download state. One column on a phone and an iPad; a short window draws two, the run first.
 */
export function QuizHomeScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const short = useIsShortWindow();
  const download = useQuizDownload();
  const climb = useClimb();
  const totals = useQuizTotals();
  const questions = useQuizQuestions();
  const rewards = useRewards();
  const nearest = useMemo(() => nearestQuizBadges(rewards?.badges ?? []), [rewards]);

  const streak = climb.phase === 'right' ? climb.number : Math.max(0, climb.number - 1);
  const startRun = () => {
    if (climb.question === null) {
      climb.restart();
    }
    router.push(quizHref.play);
  };

  const run = (
    <CurrentRunCard
      best={climb.best}
      number={climb.number}
      onPress={startRun}
      start={climb.number === 1 && climb.phase === 'asking'}
      streak={streak}
      testID="quiz-run"
    />
  );
  const level = <KnowledgeLevelCard testID="quiz-level" variant="quiz" />;
  const lists = (
    <View style={{ gap: theme.space[4] }}>
      <V2ListGroup testID="quiz-lists">
        <V2ListRow
          icon={ANSWERS_ICON}
          onPress={() => router.push(quizHref.answers)}
          subtitle={t('quiz.home.answersHint')}
          testID="quiz-answers"
          title={t('quiz.home.answers')}
          tone="green"
          value={formatNumber(totals.answered, locale)}
        />
        <V2ListRow
          icon={QUESTIONS_ICON}
          onPress={() => router.push(quizHref.questions)}
          subtitle={t('quiz.home.allHint')}
          testID="quiz-questions"
          title={t('quiz.home.all')}
          tone="green"
          value={formatNumber(questions.length, locale)}
        />
      </V2ListGroup>
      {nearest.length > 0 ? (
        <View style={{ gap: theme.space[2] }}>
          <V2GroupTitle testID="quiz-nearest-title" title={t('quiz.home.nearest')} tone="gold" />
          <V2ListGroup testID="quiz-nearest">
            {nearest.map((near) => (
              <NearestBadgeRow
                count={countLabel(t, locale, near)}
                description={badgeGoal(t, locale, near.def)}
                key={near.def.id}
                onOpen={(id) => router.push(quizBadgeHref(id))}
                progress={progressLabel(t, locale, near)}
                title={badgeTitle(t, locale, near.def)}
                view={near}
              />
            ))}
          </V2ListGroup>
        </View>
      ) : null}
    </View>
  );

  const ready = download.status === 'ready';
  const body = !ready ? (
    <QuizDownloadState download={download} testID="quiz-download" />
  ) : short ? (
    <View style={{ flexDirection: 'row', gap: theme.space[4] }}>
      <View style={{ flex: 1, gap: theme.space[4] }}>
        {run}
      </View>
      <View style={{ flex: 1, gap: theme.space[4] }}>
        {level}
        {lists}
      </View>
    </View>
  ) : (
    <View style={{ gap: theme.space[4] }}>
      {level}
      {run}
      {lists}
    </View>
  );

  return (
    <Screen railInset={false} testID="quiz-home-screen">
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6] }} testID="quiz-home-scroll">
        <ContentColumn gutter={theme.space[5]} maxWidth={WIDE_COLUMN_MAX_WIDTH} testID="quiz-home-column">
          <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
            <ScreenHeader leading={<BackButton onPress={() => router.back()} />} title={t('quiz.title')} />
            {body}
          </View>
        </ContentColumn>
      </ScrollView>
    </Screen>
  );
}
