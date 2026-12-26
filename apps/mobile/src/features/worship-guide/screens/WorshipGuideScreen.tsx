import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { PrayerGuideTopBar } from '@/features/prayer-guide/components/PrayerGuideTopBar';
import { Screen, SegmentedControl } from '@/shared/ui';

import { booksOf } from '../data/bookLookup';
import { WORSHIP_STEPS, type GuideTab } from '../data/steps';
import type { QuestionId } from '../data/questionTexts';
import { WORSHIP_TOPICS } from '../data/topics';
import { WorshipBooksPanel } from './WorshipBooksPanel';
import { WorshipRulingsPanel } from './WorshipRulingsPanel';
import { WorshipStepPanel } from './WorshipStepPanel';

type WorshipPart = 'steps' | 'rulings' | 'books';

/**
 * One worship guide (ADR 0126, ADR 0157, ADR 0158): its top bar, a switch between the steps, «أحكام وأسئلة» when the guide has
 * topics, and «الكتيبات» when it has booklets, then the part. The guide keeps its step while the screen is open, also across
 * a visit to the other parts. Composition only.
 */
/** Where a deep link opens (ADR 0159 §4): a part, a step, a topic and a question to open and scroll to. */
export type WorshipInitial = {
  part?: WorshipPart;
  step?: number;
  topic?: number;
  question?: QuestionId;
};

export function WorshipGuideScreen({ guide, initial = {} }: { guide: GuideTab; initial?: WorshipInitial }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [index, setIndex] = useState(initial.step ?? 0);
  const [part, setPart] = useState<WorshipPart>(initial.part ?? 'steps');
  const close = () => goBackOr(MENU_TAB);

  const hasTopics = WORSHIP_TOPICS[guide].length > 0;
  const hasBooks = booksOf(guide).length > 0;
  const parts: readonly WorshipPart[] = ['steps', ...(hasTopics ? (['rulings'] as const) : []), ...(hasBooks ? (['books'] as const) : [])];
  const inRulings = part === 'rulings' && hasTopics;
  const inBooks = part === 'books' && hasBooks;
  const inSteps = !inRulings && !inBooks;
  const total = WORSHIP_STEPS[guide].length;

  return (
    <Screen testID={`screen-worship-guide-${guide}`}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar
            current={index + 1}
            onClose={close}
            showProgress={inSteps}
            title={t(`worshipGuide.titles.${guide}`)}
            total={total}
          />
          {parts.length > 1 ? (
            <View
              style={{
                gap: theme.space[4],
                marginTop: theme.space[2],
                paddingBottom: theme.space[2],
                paddingHorizontal: theme.space[4],
              }}
            >
              <SegmentedControl
                label={t('worshipGuide.parts.label')}
                onChange={setPart}
                options={parts.map((key) => ({ key, label: t(`worshipGuide.parts.${key}`) }))}
                testID="worship-guide-parts"
                value={part}
              />
            </View>
          ) : null}
          {inRulings ? (
            <WorshipRulingsPanel initialTopic={initial.topic} openQuestion={initial.question ?? null} tab={guide} />
          ) : null}
          {inBooks ? <WorshipBooksPanel tab={guide} /> : null}
          {inSteps ? (
            <WorshipStepPanel
              index={index}
              onClose={close}
              onIndexChange={setIndex}
              openQuestion={initial.question ?? null}
              tab={guide}
            />
          ) : null}
        </View>
      </ContentColumn>
    </Screen>
  );
}
