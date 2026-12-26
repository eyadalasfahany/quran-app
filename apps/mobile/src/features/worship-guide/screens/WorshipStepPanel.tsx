import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { PrayerGuideNav } from '@/features/prayer-guide/components/PrayerGuideNav';
import { PrayerGuideStepHeader } from '@/features/prayer-guide/components/PrayerGuideStepHeader';
import { PrayerGuideStepStrip } from '@/features/prayer-guide/components/PrayerGuideStepStrip';

import { WorshipQuestionList } from '../components/WorshipQuestionList';
import type { QuestionId } from '../data/questionTexts';
import { WorshipSaySection } from '../components/WorshipSaySection';
import { WorshipSourceQuote } from '../components/WorshipSourceQuote';
import { worshipStepTitleKey } from '../data/keys';
import { nextAction, nextIndex, previousIndex } from '../data/navigation';
import { SOURCE_PAGES, SOURCE_QUOTES } from '../data/sourceTexts';
import { WORSHIP_STEPS, type GuideTab, type WorshipStep } from '../data/steps';
import { WORSHIP_TEXTS } from '../data/texts';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRIC_PREFIXES, metricId } from '@/features/rewards/data/metrics';

/**
 * The steps of one guide (ADR 0126): the step strip, then the step's heading, its quoted passages, its words, and the
 * fatwas under it (ADR 0157), and the bottom row. The top bar is the screen's. The caller owns the index. Composition only.
 */
export function WorshipStepPanel({
  tab,
  index,
  onIndexChange,
  onClose,
  openQuestion = null,
}: {
  tab: GuideTab;
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** A deep link's question, opened and scrolled to when it is on this step (ADR 0159 §4). */
  openQuestion?: QuestionId | null;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const listTop = useRef(0);
  const focusTop = useRef<number | null>(null);

  const steps = WORSHIP_STEPS[tab];
  const step = steps[index] as WorshipStep;
  const quote = SOURCE_QUOTES[step.quote];
  const title = t(worshipStepTitleKey(tab, step.id));
  const previous = previousIndex(index);
  const next = nextIndex(tab, index);

  const lastIndex = steps.length - 1;
  useEffect(() => {
    // The guide's last step reached counts once a day.
    if (index === lastIndex) {
      reportOncePerDay(metricId(METRIC_PREFIXES.guide, tab));
    }
  }, [index, lastIndex, tab]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [tab, index]);

  // Scrolls once the focused row and its list have both been laid out (a deep link, ADR 0159 §4).
  function scrollToFocus() {
    if (focusTop.current !== null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, listTop.current + focusTop.current - theme.space[8]), animated: false });
      focusTop.current = null;
    }
  }

  return (
    <>
      <View style={{ marginTop: theme.space[2] }}>
        <PrayerGuideStepStrip
          index={index}
          items={steps.map((item) => ({ key: item.id, title: t(worshipStepTitleKey(tab, item.id)) }))}
          label={t('prayerGuide.stepsLabel', { part: t(`worshipGuide.names.${tab}`) })}
          onSelect={onIndexChange}
          part="salah"
          testID="worship-step-strip"
        />
      </View>
      <ScrollView
        contentContainerStyle={{
          gap: theme.space[4],
          paddingBottom: theme.space[4],
          paddingTop: theme.space[4],
        }}
        ref={scrollRef}
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        testID="worship-step-scroll"
      >
        <PrayerGuideStepHeader number={index + 1} title={title} />
        <View style={{ paddingHorizontal: theme.space[4] }}>
          <WorshipSourceQuote passages={quote.passages} source={SOURCE_PAGES[quote.page]} />
        </View>
        {step.texts === undefined ? null : (
          <WorshipSaySection texts={step.texts.map((id) => WORSHIP_TEXTS[id])} />
        )}
        {step.questions === undefined ? null : (
          <WorshipQuestionList
            key={`${tab}-${step.id}`}
            label={t('worshipGuide.stepQuestions')}
            onLayoutY={(y) => {
              listTop.current = y;
              scrollToFocus();
            }}
            onOpenQuestionY={(y) => {
              focusTop.current = y;
              scrollToFocus();
            }}
            openQuestion={openQuestion !== null && step.questions.includes(openQuestion) ? openQuestion : null}
            questions={step.questions}
            testID="worship-step-questions"
          />
        )}
      </ScrollView>
      <View
        style={{
          paddingBottom: Math.max(theme.space[8], insets.bottom),
          paddingTop: theme.space[4],
        }}
      >
        <PrayerGuideNav
          action={nextAction(tab, index)}
          canPrevious={previous !== null}
          onNext={() => (next === null ? onClose() : onIndexChange(next))}
          onPrevious={() => previous !== null && onIndexChange(previous)}
        />
      </View>
    </>
  );
}
