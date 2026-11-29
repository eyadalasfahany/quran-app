import { router, type Href } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import type { GuideSurahKey } from '../data/keys';
import { SUNNAH_RECITATIONS } from '../data/steps';
import { PrayerGuideHadithRef } from './PrayerGuideHadithRef';

/**
 * «سنن القراءة» (screens/frames/prayer-guide, #PrayerGuideSunnah; ADR 0101): a card per prayer with the surahs reported
 * from the Prophet ﷺ for it. Each surah opens in the reader; each source opens its hadith in the
 * app's collection. Only the surah names are shown (ADR 0014).
 */
export function PrayerGuideSunnahList({ testID = 'prayer-guide-sunnah' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  return (
    <View style={{ gap: theme.space[3], paddingHorizontal: theme.space[4] }} testID={testID}>
      {SUNNAH_RECITATIONS.map((item) => (
        <View
          key={item.id}
          style={{
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: colors.line,
            borderRadius: theme.radius.lg,
            borderWidth: theme.stroke.hairline,
            gap: theme.space[2],
            padding: theme.space[4],
          }}
          testID={`${testID}-${item.id}`}
        >
          <UiText accessibilityRole="header" variant="headline">
            {t(`prayerGuide.sunnah.occasions.${item.id as 'witr'}`)}
          </UiText>
          {item.options.map((option, index) => (
            <Fragment key={option.surahs.join('-')}>
              {index > 0 ? (
                <UiText tone="muted" variant="caption">
                  {t('prayerGuide.sunnah.or')}
                </UiText>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] }}>
                {option.surahs.map((surah) => {
                  const name = t(`prayerGuide.surahs.${String(surah) as GuideSurahKey}`);
                  return (
                    <Pressable
                      accessibilityLabel={t('prayerGuide.openSurah', { name })}
                      accessibilityRole="button"
                      key={surah}
                      onPress={() => router.push(`/read/${surah}:1` as Href)}
                      style={({ pressed }) => ({
                        alignItems: 'center',
                        backgroundColor: theme.colors.fillSecondary,
                        borderRadius: theme.radius.pill,
                        justifyContent: 'center',
                        minHeight: theme.size.touchTarget,
                        opacity: pressed ? theme.opacity.pressed : 1,
                        paddingHorizontal: theme.space[4],
                      })}
                      testID={`${testID}-${item.id}-surah-${surah}`}
                    >
                      <UiText variant="displaySm">{name}</UiText>
                    </Pressable>
                  );
                })}
              </View>
              {option.refs.map((ref) => (
                <PrayerGuideHadithRef
                  hadith={ref}
                  key={`${ref.collection}-${ref.hadithNumber}`}
                  // One download button per collection per card: under the card's first citation of that collection.
                  offerInstall={item.options.flatMap((o) => o.refs).find((r) => r.collection === ref.collection) === ref}
                  testID={`${testID}-${item.id}-ref-${ref.collection}-${ref.hadithNumber}`}
                />
              ))}
            </Fragment>
          ))}
        </View>
      ))}
    </View>
  );
}
