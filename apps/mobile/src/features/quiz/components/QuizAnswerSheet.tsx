import * as Haptics from 'expo-haptics';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { ModalSheet, type ModalSheetControls } from '@/features/reader/components/ModalSheet';
import { TALL_SHEET_RATIO } from '@/features/reader/form-sheet';
import { Button } from '@/shared/ui/Button';
import { ListRow } from '@/shared/ui/ListRow';
import { SheetHeader } from '@/shared/ui/SheetHeader';
import { UiText } from '@/shared/ui/UiText';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import { answerDayLabel } from '../data/day-label';
import { difficultyKey } from '../data/difficulty-key';
import { useAnswerFromList } from '../data/hooks/useAnswerFromList';
import { reportHref, tafsirHref } from '../routes';

import { QuizCredit } from './QuizCredit';
import { QuizOptions } from './QuizOptions';
import { QuizQuestionCard } from './QuizQuestionCard';
import { QuizStatusMark } from './QuizStatusMark';
import { QuizWhy } from './QuizWhy';
import { ReportQuestionRow } from './ReportQuestionRow';

/**
 * One question in a sheet (docs/plans/quiz.md §3). An unanswered question shows its options and «تأكيد الإجابة»; once answered
 * (here or in a climb) it shows the reader's answers, the right one, the explanation and the credit. Opening the tafsir or
 * the report closes the sheet first.
 */
export function QuizAnswerSheet({
  questionKey,
  visible,
  onClose,
  onHidden,
  testID = 'quiz-answer-sheet',
}: {
  questionKey: string;
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { question, answers, answer } = useAnswerFromList(questionKey);
  const [selected, setSelected] = useState<number | null>(null);
  const locale = useLocale();
  const router = useRouter();
  const answered = answers.length > 0;
  // The day the sheet was opened: «اليوم» and «أمس» are read against it.
  const [now] = useState(() => Date.now());

  return (
    <ModalSheet
      label={t('quiz.questions.sheetTitle')}
      onClose={onClose}
      onHidden={onHidden}
      openRatio={TALL_SHEET_RATIO}
      testID={testID}
      visible={visible}
      header={
        <SheetHeader
          closeLabel={t('quiz.play.close')}
          onClose={onClose}
          subtitle={question === null ? null : t('quiz.play.eyebrow', { category: question.categoryName, difficulty: t(`quiz.play.difficulty.${difficultyKey(question.difficulty)}`) })}
          testID={`${testID}-header`}
          title={t('quiz.questions.sheetTitle')}
        />
      }
    >
      {(sheet: ModalSheetControls) => {
        if (question === null) {
          return null;
        }

        if (!answered) {
          const submit = () => {
            if (selected === null) {
              return;
            }
            const right = question.options.find((option) => option.position === selected)?.isRight === true;
            if (answer(selected)) {
              void Haptics.notificationAsync(
                right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
              ).catch(() => undefined);
            }
          };
          return (
            <View style={{ gap: 14 }} testID={`${testID}-question`}>
              <QuizQuestionCard category={question.categoryName} difficulty={question.difficulty} text={question.text} />
              <QuizOptions onSelect={setSelected} options={question.options} revealed={false} selected={selected} />
              <Button disabled={selected === null} label={t('quiz.play.confirm')} onPress={submit} stretch testID={`${testID}-confirm`} variant="primary" />
            </View>
          );
        }

        const latest = answers[0];
        if (latest === undefined) {
          return null;
        }
        const optionText = (position: number) =>
          question.options.find((option) => option.position === position)?.text ?? '';
        // Leaving for the tafsir or the report closes the sheet first (docs/plans/quiz.md §3).
        const go = (href: Href) => sheet.closeThen(() => router.push(href));

        return (
          <View style={{ gap: 14 }} testID={`${testID}-answered`}>
            <QuizQuestionCard
              category={question.categoryName}
              difficulty={question.difficulty}
              eyebrow={t('quiz.answers.last', { when: answerDayLabel(t, latest.answeredAt, now, locale) })}
              text={question.text}
            />
            <QuizOptions options={question.options} revealed selected={latest.chosen} />
            <QuizWhy
              explanation={question.explanation}
              explanationSource={question.explanationSource}
              onOpenVerse={(verseKey) => go(tafsirHref(verseKey))}
              verseKey={question.verseKey}
            />
            <V2GroupTitle title={t('quiz.answers.yours')} tone="green" />
            <V2ListGroup>
              {answers.map((entry) => (
                <ListRow
                  key={entry.id}
                  leading={<QuizStatusMark state={entry.correct ? 'right' : 'wrong'} />}
                  title={optionText(entry.chosen)}
                  trailing={
                    <UiText tone="muted" variant="caption">
                      {answerDayLabel(t, entry.answeredAt, now, locale)}
                    </UiText>
                  }
                />
              ))}
            </V2ListGroup>
            <QuizCredit questionKey={question.key} />
            <ReportQuestionRow onReport={() => go(reportHref(question.key))} testID={`${testID}-report`} />
          </View>
        );
      }}
    </ModalSheet>
  );
}

