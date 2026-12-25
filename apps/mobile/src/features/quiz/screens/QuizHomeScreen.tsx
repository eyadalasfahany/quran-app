import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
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

import { goBackOr, HOME_TAB } from '@/core/navigation/go-back';
import { PlayTogetherSection } from '@/features/quiz-rooms/components/PlayTogetherSection';
import { ReturnToRoomSection } from '@/features/quiz-rooms/components/ReturnToRoomSection';
import { RoomHowToSheet } from '@/features/quiz-rooms/components/RoomHowToSheet';
import { useSavedRoom } from '@/features/quiz-rooms/hooks/useSavedRoom';

import { CurrentRunCard } from '../components/CurrentRunCard';
import { KnowledgeLevelCard } from '../components/KnowledgeLevelCard';
import { QuizCategorySheet } from '../components/QuizCategorySheet';
import { QuizDownloadState } from '../components/QuizDownloadState';
import { useClimb } from '../data/hooks/useClimb';
import { useClimbCategory } from '../data/hooks/useClimbCategory';
import { useQuizDownload } from '../data/hooks/useQuizDownload';
import { useQuizTotals } from '../data/hooks/useQuizTotals';
import { nearestQuizBadges } from '../data/nearest-medals';
import { quizBadgeHref, quizHref } from '../routes';

const ANSWERS_ICON: IconName = { ios: 'clock', android: 'schedule' };

/**
 * «اختبر معلوماتك» (frame QuizHome): the knowledge level, the current climb, my answers and the nearest medals. Without the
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
  const saved = useSavedRoom();
  const category = useClimbCategory();
  const [howTo, setHowTo] = useState(false);
  const [picking, setPicking] = useState(false);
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
      category={category.selected?.name ?? t('quiz.category.all')}
      number={climb.number}
      onPickCategory={() => setPicking(true)}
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
  // Rooms need no pack: the server sends each question, so the card shows before the download too.
  const together = saved.room === null ? <PlayTogetherSection onHowTo={() => setHowTo(true)} testID="quiz-together" /> : null;
  const body = !ready ? (
    <View style={{ gap: theme.space[4] }}>
      <QuizDownloadState download={download} testID="quiz-download" />
      {together}
    </View>
  ) : short ? (
    <View style={{ flexDirection: 'row', gap: theme.space[4] }}>
      <View style={{ flex: 1, gap: theme.space[4] }}>
        {run}
        {together}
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
      {together}
      {lists}
    </View>
  );

  return (
    <Screen railInset={false} testID="quiz-home-screen">
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6] }} testID="quiz-home-scroll">
        <ContentColumn gutter={theme.space[5]} maxWidth={WIDE_COLUMN_MAX_WIDTH} testID="quiz-home-column">
          <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
            <ScreenHeader leading={<BackButton onPress={() => goBackOr(HOME_TAB)} />} title={t('quiz.title')} />
            {saved.room === null ? null : <ReturnToRoomSection onLeft={saved.forget} room={saved.room} testID="quiz-return" />}
            {body}
          </View>
        </ContentColumn>
      </ScrollView>
      <QuizCategorySheet
        categories={category.categories}
        onClose={() => setPicking(false)}
        onSelect={(slug) => {
          setPicking(false);
          category.choose(slug);
        }}
        selected={category.selected?.slug ?? null}
        visible={picking}
      />
      <RoomHowToSheet initialPart="create" onDismiss={() => setHowTo(false)} testID="quiz-how-to" visible={howTo} />
    </Screen>
  );
}
