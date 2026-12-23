import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { PrayerGuideSectionLabel } from '@/features/prayer-guide/components/PrayerGuideSectionLabel';
import { PrayerGuideTextCard } from '@/features/prayer-guide/components/PrayerGuideTextCard';
import type { GuideText } from '@/features/prayer-guide/data/texts';

/** The «قل» label and one card per text said in this step, in order: the same look as the prayer guide's section. */
export function WorshipSaySection({ texts, testID = 'worship-say' }: { texts: readonly GuideText[]; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ gap: 10, paddingHorizontal: theme.space[4] }} testID={testID}>
      <PrayerGuideSectionLabel label={t('prayerGuide.say')} />
      {texts.map((text, i) => (
        <PrayerGuideTextCard key={`${testID}-${i}`} testID={`${testID}-${i}`} text={text} />
      ))}
    </View>
  );
}
