import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { Screen, SegmentedControl } from '@/shared/ui';

import { PrayerGuideKhuffList } from '../components/PrayerGuideKhuffList';
import { PrayerGuideNav } from '../components/PrayerGuideNav';
import { PrayerGuideRakahsTable } from '../components/PrayerGuideRakahsTable';
import { PrayerGuideSaySection } from '../components/PrayerGuideSaySection';
import { PrayerGuideSectionLabel } from '../components/PrayerGuideSectionLabel';
import { PrayerGuideSketch } from '../components/PrayerGuideSketch';
import { PrayerGuideStepHeader } from '../components/PrayerGuideStepHeader';
import { PrayerGuideStepStrip } from '../components/PrayerGuideStepStrip';
import { PrayerGuideSunnahList } from '../components/PrayerGuideSunnahList';
import { PrayerGuideSurahRow } from '../components/PrayerGuideSurahRow';
import { PrayerGuideTopBar } from '../components/PrayerGuideTopBar';
import type { GuideStepKey } from '../data/keys';
import { nextAction, nextPosition, previousPosition, type GuidePosition } from '../data/navigation';
import { prefetchGuideImages } from '../data/images';
import { GUIDE_STEPS, type GuidePart, type GuideStep } from '../data/steps';

/**
 * How to pray (screens/frames/prayer-guide, ADR 0101): a segmented switch between wudu and salah, one step per page, and
 * a fixed bottom row. Composition only: the parts are in components/, the step order in data/navigation.
 */
export function PrayerGuideScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();
  const [position, setPosition] = useState<GuidePosition>({
    part: 'wudu',
    index: 0,
  });
  const scrollRef = useRef<ScrollViewInstance>(null);

  const steps = GUIDE_STEPS[position.part];
  // navigation.ts keeps position.index inside its part, so the entry is always there.
  const step = steps[position.index] as GuideStep;
  const stepKey = step.id as GuideStepKey;
  const title = t(`prayerGuide.steps.${stepKey}.title`);
  const previous = previousPosition(position);

  // Every illustration downloads in the background on first open, so later steps and offline use are ready.
  useEffect(() => {
    prefetchGuideImages();
  }, []);

  // A new step starts at its top, like a new page.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [position]);

  const choosePart = (part: GuidePart) => setPosition({ part, index: 0 });
  const close = () => goBackOr(MENU_TAB);
  const onNext = () => {
    const next = nextPosition(position);
    if (next === null) {
      close();
      return;
    }
    setPosition(next);
  };

  return (
    <Screen testID="screen-prayer-guide">
      {/* The components keep their own side margins; the column only caps the width on wide windows. */}
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar current={position.index + 1} onClose={close} total={steps.length} />
          <View
            style={{
              gap: theme.space[4],
              marginTop: theme.space[2],
              paddingBottom: theme.space[2],
              paddingHorizontal: theme.space[4],
            }}
          >
            <SegmentedControl
              label={t('prayerGuide.parts.label')}
              onChange={choosePart}
              options={[
                { key: 'wudu', label: t('prayerGuide.parts.wudu') },
                { key: 'salah', label: t('prayerGuide.parts.salah') },
              ]}
              testID="prayer-guide-parts"
              value={position.part}
            />
          </View>
          <PrayerGuideStepStrip
            index={position.index}
            onSelect={(index) => setPosition({ part: position.part, index })}
            part={position.part}
          />
          <ScrollView
            contentContainerStyle={{
              gap: theme.space[4],
              paddingBottom: theme.space[4],
              paddingTop: theme.space[4],
            }}
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            testID="prayer-guide-scroll"
          >
            {step.table === 'rakahs' ? <PrayerGuideRakahsTable /> : null}
            {step.sketch === null ? null : <PrayerGuideSketch id={step.sketch} title={title} />}
            <PrayerGuideStepHeader
              body={t(`prayerGuide.steps.${stepKey}.body`)}
              number={position.index + 1}
              repeat={step.repeat}
              title={title}
            />
            {step.surah === undefined ? null : (
              <View style={{ gap: 10, paddingHorizontal: theme.space[4] }}>
                <PrayerGuideSectionLabel label={t('prayerGuide.recite')} />
                <PrayerGuideSurahRow surah={step.surah} />
              </View>
            )}
            {step.texts === undefined ? null : <PrayerGuideSaySection texts={step.texts} />}
            {step.list === 'sunnahRecitations' ? <PrayerGuideSunnahList /> : null}
          {step.list === 'khuff' ? <PrayerGuideKhuffList /> : null}
          </ScrollView>
          <View
            style={{
              paddingBottom: Math.max(theme.space[8], insets.bottom),
              paddingTop: theme.space[4],
            }}
          >
            <PrayerGuideNav
              action={nextAction(position)}
              canPrevious={previous !== null}
              onNext={onNext}
              onPrevious={() => previous !== null && setPosition(previous)}
            />
          </View>
        </View>
      </ContentColumn>
    </Screen>
  );
}
