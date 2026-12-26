import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { PrayerGuideTopBar } from '@/features/prayer-guide/components/PrayerGuideTopBar';
import { Screen, SegmentedControl } from '@/shared/ui';

import { WORSHIP_STEPS, type GuideTab } from '../data/steps';
import { WORSHIP_TOPICS } from '../data/topics';
import { WorshipRulingsPanel } from './WorshipRulingsPanel';
import { WorshipStepPanel } from './WorshipStepPanel';

type WorshipPart = 'steps' | 'rulings';

/**
 * One worship guide (ADR 0126, ADR 0157): its top bar, a switch between the steps and «أحكام وأسئلة» when the guide has
 * topics, then the part. The guide keeps its step while the screen is open, also across a visit to the rulings.
 * Composition only.
 */
export function WorshipGuideScreen({ guide }: { guide: GuideTab }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const [part, setPart] = useState<WorshipPart>('steps');
  const close = () => goBackOr(MENU_TAB);

  const hasTopics = WORSHIP_TOPICS[guide].length > 0;
  const inRulings = hasTopics && part === 'rulings';
  const total = WORSHIP_STEPS[guide].length;

  return (
    <Screen testID={`screen-worship-guide-${guide}`}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar
            current={index + 1}
            onClose={close}
            showProgress={!inRulings}
            title={t(`worshipGuide.titles.${guide}`)}
            total={total}
          />
          {hasTopics ? (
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
                options={[
                  { key: 'steps', label: t('worshipGuide.parts.steps') },
                  { key: 'rulings', label: t('worshipGuide.parts.rulings') },
                ]}
                testID="worship-guide-parts"
                value={part}
              />
            </View>
          ) : null}
          {inRulings ? (
            <WorshipRulingsPanel tab={guide} />
          ) : (
            <WorshipStepPanel index={index} onClose={close} onIndexChange={setIndex} tab={guide} />
          )}
        </View>
      </ContentColumn>
    </Screen>
  );
}
