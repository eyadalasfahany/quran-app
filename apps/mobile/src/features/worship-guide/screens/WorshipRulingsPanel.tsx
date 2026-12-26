import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { PrayerGuideStepHeader } from '@/features/prayer-guide/components/PrayerGuideStepHeader';
import { PrayerGuideStepStrip } from '@/features/prayer-guide/components/PrayerGuideStepStrip';

import { WorshipQuestionList } from '../components/WorshipQuestionList';
import type { QuestionId } from '../data/questionTexts';
import type { GuideTab } from '../data/steps';
import { WORSHIP_TOPICS, type WorshipTopicId } from '../data/topics';

/** The locale key of a topic's title (the locale files hold one per topic id). */
const topicTitleKey = (id: WorshipTopicId) => `worshipGuide.topics.${id}` as const;

/**
 * The «أحكام وأسئلة» part of a guide (ADR 0157): topics that belong to no single step, one per page, each with its
 * questions. The topic strip, then the topic's heading and its questions. Composition only.
 */
export function WorshipRulingsPanel({
  tab,
  initialTopic = 0,
  openQuestion = null,
}: {
  tab: GuideTab;
  /** A deep link's topic (ADR 0159 §4). */
  initialTopic?: number;
  openQuestion?: QuestionId | null;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(initialTopic);
  const listTop = useRef(0);
  const focusTop = useRef<number | null>(null);

  const topics = WORSHIP_TOPICS[tab];
  const topic = topics[index];

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index]);

  // Scrolls once the focused row and its list have both been laid out (a deep link, ADR 0159 §4).
  function scrollToFocus() {
    if (focusTop.current !== null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, listTop.current + focusTop.current - theme.space[8]), animated: false });
      focusTop.current = null;
    }
  }

  if (topic === undefined) {
    return null;
  }

  return (
    <>
      <View style={{ marginTop: theme.space[2] }}>
        <PrayerGuideStepStrip
          index={index}
          items={topics.map((item) => ({ key: item.id, title: t(topicTitleKey(item.id)) }))}
          label={t('worshipGuide.topicsLabel')}
          numbered={false}
          onSelect={setIndex}
          part="salah"
          testID="worship-topic-strip"
        />
      </View>
      <ScrollView
        contentContainerStyle={{
          gap: theme.space[4],
          paddingBottom: Math.max(theme.space[8], insets.bottom),
          paddingTop: theme.space[4],
        }}
        ref={scrollRef}
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        testID="worship-rulings-scroll"
      >
        <PrayerGuideStepHeader caption={null} number={index + 1} title={t(topicTitleKey(topic.id))} />
        <WorshipQuestionList
          key={topic.id}
          onLayoutY={(y) => {
            listTop.current = y;
            scrollToFocus();
          }}
          onOpenQuestionY={(y) => {
            focusTop.current = y;
            scrollToFocus();
          }}
          openQuestion={openQuestion !== null && topic.questions.includes(openQuestion) ? openQuestion : null}
          questions={topic.questions}
          testID="worship-topic-questions"
        />
      </ScrollView>
    </>
  );
}
