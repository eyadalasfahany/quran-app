import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ElementRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH, useIsShortWindow, useWindowClass } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { Screen } from '@/shared/ui/Screen';
import { UiText } from '@/shared/ui/UiText';

import { QuizCredit } from '../components/QuizCredit';
import { QuizDifficultyBar } from '../components/QuizDifficultyBar';
import { QuizOptions } from '../components/QuizOptions';
import { QuizQuestionCard } from '../components/QuizQuestionCard';
import { QuizVerdict } from '../components/QuizVerdict';
import { QuizWhy } from '../components/QuizWhy';
import { ReportQuestionRow } from '../components/ReportQuestionRow';
import { useClimb } from '../data/hooks/useClimb';
import { quizHref, reportHref, tafsirHref } from '../routes';

const CLOSE = { ios: 'xmark', android: 'close' } as const;

/**
 * The climb's question (frame QuizQuestion, QuizAnswerRight, QuizAnswerWrong). Choose, then «تأكيد الإجابة»; a right answer goes
 * on with «السؤال التالي»; a wrong one ends the run: «ابدأ من السؤال الأول» and «إجاباتي السابقة». Buttons are pinned above the
 * safe area on a phone and scroll with the content on an iPad. A short window draws two columns.
 */
export function QuizPlayScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const windowClass = useWindowClass();
  const short = useIsShortWindow();
  const climb = useClimb();
  // The option weighed for this question. It belongs to one question and phase, so a new question starts with nothing chosen.
  const [pick, setPick] = useState<{ token: string; position: number } | null>(null);
  const token = `${climb.number}:${climb.phase}:${climb.question?.key ?? ''}`;
  const selected = pick !== null && pick.token === token ? pick.position : null;
  const setSelected = (position: number) => setPick({ position, token });
  const scroll = useRef<ElementRef<typeof ScrollView>>(null);
  const question = climb.question;
  const revealed = climb.phase !== 'asking';
  const choice = climb.chosen ?? selected;

  // A new question (or a new run) starts with the page at the top.
  useEffect(() => {
    scroll.current?.scrollTo({ animated: false, y: 0 });
  }, [token]);

  // No climb yet (the screen opened straight from «ابدأ» or a restored app): start one from question 1. With no pack the
  // climb stays empty and the empty state shows.
  const { restart } = climb;
  const missing = question === null;
  useEffect(() => {
    if (missing) {
      restart();
    }
    // `restart` is a new function on every render; the climb is started once per time it is missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (question === null) {
    return (
      <Screen railInset={false} testID="quiz-play-screen">
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            action={{ label: t('quiz.play.close'), onPress: () => goBackOr(quizHref.home) }}
            body={t('quiz.unavailable.body')}
            title={t('quiz.unavailable.title')}
          />
        </View>
      </Screen>
    );
  }

  const streakText = t('quiz.run.streak', { count: climb.number, formatted: formatNumber(climb.number, locale) });
  const wrongText = t('quiz.verdict.wrongSub', {
    best: formatNumber(climb.best, locale),
    formatted: formatNumber(climb.number, locale),
  });
  const answer = () => {
    if (selected === null) {
      return;
    }
    const right = question.options.find((option) => option.position === selected)?.isRight === true;
    climb.answer(selected);
    void Haptics.notificationAsync(
      right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => undefined);
  };
  const actions = !revealed ? (
    <Button disabled={choice === null} label={t('quiz.play.confirm')} onPress={answer} stretch testID="quiz-play-confirm" variant="primary" />
  ) : climb.phase === 'right' ? (
    <Button label={t('quiz.play.next')} onPress={() => climb.next()} stretch testID="quiz-play-next" variant="primary" />
  ) : (
    <View style={{ gap: theme.space[3] }}>
      <Button label={t('quiz.play.restart')} onPress={() => climb.restart()} stretch testID="quiz-play-restart" variant="primary" />
      <Button label={t('quiz.play.previous')} onPress={() => router.push(quizHref.answers)} stretch variant="secondary" testID="quiz-play-previous" />
    </View>
  );

  const header = (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
      <IconButton icon={CLOSE} label={t('quiz.play.close')} onPress={() => goBackOr(quizHref.home)} testID="quiz-play-close" variant="raised" />
      <View style={{ flex: 1 }}>
        <UiText accessibilityRole="header" variant="displayMd">
          {t('quiz.run.question', { formatted: formatNumber(climb.number, locale) })}
        </UiText>
        <UiText tone="muted" variant="caption">
          {t('quiz.run.best')} {formatNumber(climb.best, locale)}
        </UiText>
      </View>
    </View>
  );

  const verdict = revealed ? (
    <QuizVerdict
      right={climb.phase === 'right'}
      subtitle={climb.phase === 'right' ? streakText : wrongText}
      testID="quiz-play-verdict"
      title={climb.phase === 'right' ? t('quiz.verdict.right') : t('quiz.verdict.wrong')}
    />
  ) : null;
  const iPad = !short && windowClass !== 'compact';
  const card = <QuizQuestionCard category={question.categoryName} difficulty={question.difficulty} large={iPad} testID="quiz-play-question" text={question.text} />;
  const options = (
    <QuizOptions
      large={iPad}
      onSelect={setSelected}
      options={question.options}
      revealed={revealed}
      selected={choice}
      testID="quiz-play-options"
    />
  );
  const why = revealed ? (
    <View style={{ gap: theme.space[3] }}>
      <QuizWhy
        explanation={question.explanation}
        explanationSource={question.explanationSource}
        onOpenVerse={(verseKey) => router.push(tafsirHref(verseKey))}
        testID="quiz-play-why"
        verseKey={question.verseKey}
      />
      <QuizCredit questionKey={question.key} />
      <ReportQuestionRow onReport={() => router.push(reportHref(question.key))} testID="quiz-play-report" />
    </View>
  ) : null;

  // After the answer the verdict takes the bar's place (frames QuizAnswerRight and QuizAnswerWrong).
  const difficulty = revealed ? null : <QuizDifficultyBar number={climb.number} testID="quiz-play-difficulty" />;

  if (short) {
    return (
      <Screen railInset={false} testID="quiz-play-screen">
        <View style={{ flex: 1, flexDirection: 'row', gap: theme.space[5], paddingHorizontal: theme.space[5], paddingTop: theme.space[3] }}>
          <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[4] }} ref={scroll} style={{ flex: 1 }}>
            <View style={{ gap: theme.space[4] }}>
              {header}
              {difficulty}
              {verdict}
              {card}
              {why}
            </View>
          </ScrollView>
          <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[4] }} style={{ flex: 1 }}>
            <View style={{ gap: theme.space[4] }}>
              {options}
              {actions}
            </View>
          </ScrollView>
        </View>
      </Screen>
    );
  }

  const content = (
    <View style={{ gap: theme.space[4] }}>
      {header}
      {difficulty}
      {verdict}
      {card}
      {options}
      {why}
      {iPad ? actions : null}
    </View>
  );

  return (
    <Screen railInset={false} testID="quiz-play-screen">
      <ScrollView {...HIDDEN_SCROLL_INDICATORS}
        contentContainerStyle={{
          // An iPad's buttons scroll with the content, so the content itself clears the home indicator.
          paddingBottom: (iPad ? insets.bottom : 0) + theme.space[4],
          paddingHorizontal: iPad ? 0 : theme.space[5],
          paddingTop: theme.space[3],
        }}
        ref={scroll}
        testID="quiz-play-scroll"
      >
        {iPad ? (
          <ContentColumn gutter={theme.space[5]} maxWidth={WIDE_COLUMN_MAX_WIDTH} testID="quiz-play-column">
            {content}
          </ContentColumn>
        ) : (
          content
        )}
      </ScrollView>
      {iPad ? null : (
        <View testID="quiz-play-actions" style={{ paddingBottom: insets.bottom + theme.space[4], paddingHorizontal: theme.space[5], paddingTop: theme.space[3] }}>
          {actions}
        </View>
      )}
    </Screen>
  );
}

