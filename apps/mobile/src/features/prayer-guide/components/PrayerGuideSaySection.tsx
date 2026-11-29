import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { GUIDE_TEXTS, type GuideTextId } from '../data/texts';
import { PrayerGuideSectionLabel } from './PrayerGuideSectionLabel';
import { PrayerGuideTextCard } from './PrayerGuideTextCard';

/** The «قل» label and one card per text said in this step, in order. */
export function PrayerGuideSaySection({ texts, testID = 'prayer-guide-say' }: { texts: readonly GuideTextId[]; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ gap: 10, paddingHorizontal: theme.space[4] }} testID={testID}>
      <PrayerGuideSectionLabel label={t('prayerGuide.say')} />
      {texts.map((id) => (
        <PrayerGuideTextCard key={id} testID={`${testID}-${id}`} text={GUIDE_TEXTS[id]} />
      ))}
    </View>
  );
}
