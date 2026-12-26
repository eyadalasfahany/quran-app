import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { formatNumber, useLocale } from '@/core/i18n';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { Screen, SegmentedControl } from '@/shared/ui';

import { PrayerFiqhItemCard } from '../components/PrayerFiqhItemCard';
import { PrayerFiqhSource } from '../components/PrayerFiqhSource';
import { PrayerFiqhUnavailableState } from '../components/PrayerFiqhUnavailableState';
import { PrayerGuideHadithRef } from '../components/PrayerGuideHadithRef';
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
import { usePrayerFiqhGuide } from '../data/usePrayerFiqhGuide';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRIC_PREFIXES, metricId } from '@/features/rewards/data/metrics';

/**
 * How to pray (screens/frames/prayer-guide, ADR 0101, ADR 0111, ADR 0154): a segmented switch between wudu, salah, النوافل and أحكام, one
 * step (or fiqh topic) per page, and a fixed bottom row. أحكام uses the same strip, header and bottom row as the other
 * parts; its topics come from the installed pack. Composition only: the parts are in components/, the order in
 * data/navigation.
 */
/** Opens the guide at a deep link's position (ADR 0159 §4); with none, at the start of wudu. */
export function PrayerGuideScreen({ initial }: { initial?: GuidePosition } = {}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const insets = useScreenInsets();
  const [position, setPosition] = useState<GuidePosition>(
    initial ?? {
      part: 'wudu',
      index: 0,
    },
  );
  const scrollRef = useRef<ScrollViewInstance>(null);

  const isFiqh = position.part === 'fiqh';
  // النوافل are separate prayers, not steps in order, so nothing there is counted (ADR 0154).
  const isNafl = position.part === 'nafl';
  const fiqh = usePrayerFiqhGuide(isFiqh ? position.index : 0);
  const fiqhCount = fiqh.available ? fiqh.topics.length : 0;
  const total = isFiqh ? fiqhCount : GUIDE_STEPS[position.part].length;
  const step = isFiqh ? undefined : (GUIDE_STEPS[position.part][position.index] as GuideStep);
  const stepKey = step?.id as GuideStepKey | undefined;
  const title = stepKey === undefined ? '' : t(`prayerGuide.steps.${stepKey}.title`);
  const previous = previousPosition(position);
  const nextNafl = isNafl ? (GUIDE_STEPS.nafl[position.index + 1]?.id as GuideStepKey | undefined) : undefined;

  useEffect(() => {
    // The part's last step reached counts once a day.
    if (total > 0 && position.index === total - 1) {
      reportOncePerDay(metricId(METRIC_PREFIXES.guide, position.part));
    }
  }, [position.part, position.index, total]);

  useEffect(() => {
    prefetchGuideImages();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [position]);

  const choosePart = (part: GuidePart) => setPosition({ part, index: 0 });
  const close = () => goBackOr(MENU_TAB);
  const onNext = () => {
    const next = nextPosition(position, fiqhCount);
    if (next === null) {
      close();
      return;
    }
    setPosition(next);
  };

  return (
    <Screen testID="screen-prayer-guide">
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <PrayerGuideTopBar current={position.index + 1} onClose={close} showProgress={total > 0 && !isNafl} total={total} />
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
                { key: 'nafl', label: t('prayerGuide.parts.nafl') },
                { key: 'fiqh', label: t('prayerGuide.parts.fiqh') },
              ]}
              testID="prayer-guide-parts"
              value={position.part}
            />
          </View>
          {total === 0 ? null : (
            <PrayerGuideStepStrip
              // A new strip per part: the last part's chip positions would scroll this one to the wrong place.
              key={position.part}
              index={position.index}
              numbered={!isNafl}
              items={isFiqh ? fiqh.topics.map((topic) => ({ key: topic.slug, title: topic.title })) : undefined}
              onSelect={(index) => setPosition({ part: position.part, index })}
              part={position.part}
            />
          )}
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
            testID="prayer-guide-scroll"
          >
            {isFiqh && fiqh.ready && !fiqh.available ? (
              <View style={{ paddingHorizontal: theme.space[4] }}>
                <PrayerFiqhUnavailableState />
              </View>
            ) : null}
            {isFiqh && fiqh.available && fiqh.topic !== null ? (
              <>
                <PrayerGuideStepHeader
                  body={fiqh.topic.summary}
                  caption={t('prayerGuide.fiqh.topicNumber', { number: formatNumber(position.index + 1, locale) })}
                  number={position.index + 1}
                  title={fiqh.topic.title}
                />
                <View style={{ gap: theme.space[4], paddingHorizontal: theme.space[4] }}>
                  {fiqh.topic.items.map((item) => (
                    <PrayerFiqhItemCard item={item} key={item.slug} testID={`prayer-guide-fiqh-item-${item.slug}`} />
                  ))}
                  <PrayerFiqhSource />
                </View>
              </>
            ) : null}
            {step?.table === 'rakahs' ? <PrayerGuideRakahsTable /> : null}
            {step?.sketch === null || step?.sketch === undefined ? null : (
              <PrayerGuideSketch id={step.sketch} title={title} />
            )}
            {stepKey === undefined ? null : (
              <PrayerGuideStepHeader
                body={t(`prayerGuide.steps.${stepKey}.body`)}
                caption={isNafl ? null : undefined}
                number={position.index + 1}
                repeat={step?.repeat}
                title={title}
              />
            )}
            {step?.surah === undefined ? null : (
              <View style={{ gap: 10, paddingHorizontal: theme.space[4] }}>
                <PrayerGuideSectionLabel label={t('prayerGuide.recite')} />
                <PrayerGuideSurahRow surah={step.surah} />
              </View>
            )}
            {step?.texts === undefined ? null : <PrayerGuideSaySection texts={step.texts} />}
            {step?.refs === undefined ? null : (
              <View style={{ paddingHorizontal: theme.space[4] }}>
                {step.refs.map((hadith) => (
                  <PrayerGuideHadithRef
                    hadith={hadith}
                    key={`${hadith.collection}-${hadith.hadithNumber}`}
                    testID={`prayer-guide-ref-${hadith.collection}-${hadith.hadithNumber}`}
                  />
                ))}
              </View>
            )}
            {step?.list === 'sunnahRecitations' ? <PrayerGuideSunnahList /> : null}
            {step?.list === 'khuff' ? <PrayerGuideKhuffList /> : null}
          </ScrollView>
          <View
            style={{
              paddingBottom: Math.max(theme.space[8], insets.bottom),
              paddingTop: theme.space[4],
            }}
          >
            <PrayerGuideNav
              action={nextAction(position, fiqhCount)}
              canPrevious={previous !== null}
              nextLabel={nextNafl === undefined ? undefined : t(`prayerGuide.steps.${nextNafl}.title`)}
              onNext={onNext}
              onPrevious={() => previous !== null && setPosition(previous)}
              previousLabel={isNafl ? t('hadith.pager.previous') : undefined}
            />
          </View>
        </View>
      </ContentColumn>
    </Screen>
  );
}