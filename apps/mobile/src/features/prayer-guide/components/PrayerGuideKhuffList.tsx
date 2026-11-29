import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { KHUFF_POINTS } from '../data/steps';
import { PrayerGuideHadithRef } from './PrayerGuideHadithRef';

/**
 * «المسح على الخفين» inside the washing-the-feet step (screens/frames/prayer-guide, #PrayerGuideWuduFeet; ADR 0101 §12):
 * its heading and one line, then one card with a row per condition, each with the hadith it rests on. The last row only
 * records that scholars differ on cloth socks, with both sides' hadith.
 */
export function PrayerGuideKhuffList({ testID = 'prayer-guide-khuff' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View style={{ gap: theme.space[3], paddingHorizontal: theme.space[4] }} testID={testID}>
      <View style={{ gap: theme.space[1] }}>
        <UiText accessibilityRole="header" variant="headline">
          {t('prayerGuide.khuff.title')}
        </UiText>
        <UiText variant="body">{t('prayerGuide.khuff.intro')}</UiText>
      </View>
      <View
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.line,
          borderRadius: theme.radius.lg,
          borderWidth: theme.stroke.hairline,
          overflow: 'hidden',
        }}
        testID={`${testID}-card`}
      >
        {KHUFF_POINTS.map((point, index) => (
          <View
            key={point.id}
            style={{
              borderTopColor: colors.line,
              borderTopWidth: index === 0 ? 0 : theme.stroke.hairline,
              gap: theme.space[2],
              padding: theme.space[4],
            }}
            testID={`${testID}-${point.id}`}
          >
            <UiText variant="body">{t(`prayerGuide.khuff.${point.id as 'purity'}`)}</UiText>
            {point.refs.map((ref, i) => (
              <PrayerGuideHadithRef
                hadith={ref}
                key={`${ref.collection}-${ref.hadithNumber}`}
                // One download button per collection in a row.
                offerInstall={point.refs.findIndex((r) => r.collection === ref.collection) === i}
                testID={`${testID}-${point.id}-ref-${ref.collection}-${ref.hadithNumber}`}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
