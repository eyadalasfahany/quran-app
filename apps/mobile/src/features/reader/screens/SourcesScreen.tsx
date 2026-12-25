import type { Href } from 'expo-router';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { goBackOr } from '@/core/navigation/go-back';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { AMGAD_SAMIR_URL } from '@/features/muhasaba/routes';
import { QUIZ_SOURCE_URL } from '@/features/quiz/data/source';
import { SettingsGroup } from '@/features/settings/components/SettingsGroup';
import { SettingsHeader } from '@/features/settings/components/SettingsHeader';
import { useSeerahBook } from '@/features/seerah/hooks';
import { ListRow, Screen, UiText } from '@/shared/ui';

type SourceEntry = { key: string; url: string; ltr?: boolean; i18n?: string; text?: string; seerahBook?: boolean };

// Rows whose text is not under reader.sources (the Hadith sources, frame HadithCollSources) name their i18n prefix.
const SOURCES: readonly SourceEntry[] = [
  { key: 'qf', url: 'https://quran.foundation' },
  { key: 'tanzil', url: 'https://tanzil.net' },
  { key: 'kfgqpc', url: 'https://qurancomplex.gov.sa' },
  { key: 'mp3quran', url: 'https://mp3quran.net' },
  { key: 'way2quran', url: 'https://way2quran.com' },
  { key: 'itqan', url: 'https://cms.itqan.dev' },
  { key: 'qul', url: 'https://qul.tarteel.ai' },
  { key: 'opendua', url: 'https://opendua.org/developers', ltr: true },
  { key: 'hadeethenc', url: 'https://hadeethenc.com' },
  { key: 'masnun', url: 'https://github.com/islamicapi/masnun-dua' },
  { key: 'sunnahcom', url: 'https://sunnah.com' },
  { key: 'adhan', url: 'https://github.com/batoulapps/adhan-js' },
  { key: 'fonts', url: 'https://openfontlicense.org' },
  { key: 'fawazahmed0', url: 'https://github.com/fawazahmed0/hadith-api', i18n: 'hadith.sources' },
  { key: 'openiti', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', i18n: 'hadith.sources' },
  { key: 'hadithapicom', url: 'https://hadithapi.com', i18n: 'hadith.sources' },
  { key: 'meeatif', url: 'https://huggingface.co/datasets/meeAtif/hadith_datasets', i18n: 'hadith.sources' },
  { key: 'hadithjson', url: 'https://github.com/AhmedBaset/hadith-json', i18n: 'hadith.sources' },
  // The explanations of the 99 names (ADR 0147).
  { key: 'khattabi', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', i18n: 'names.sources' },
  // «محاسبة اليوم» (ADR 0153).
  { key: 'amgadsamir', url: AMGAD_SAMIR_URL, i18n: 'muhasaba.sources' },
  // Phase 8: the Seerah book (ADR 0091) and the coastlines its map is drawn from (frame SeerahSources).
  { key: 'seerahOpeniti', text: 'openiti', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', i18n: 'seerah.sources', seerahBook: true },
  { key: 'naturalEarth', url: 'https://www.naturalearthdata.com', i18n: 'seerah.sources' },
  // The quiz questions and answers (ADR 0140, 0155, frame QuizSources): the last rows.
  { key: 'dorar', url: 'https://dorar.net', i18n: 'quiz.sources' },
  { key: 'iman', url: QUIZ_SOURCE_URL.iman, i18n: 'quiz.sources' },
];

export function SourcesScreen({ testID }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const seerahBook = useSeerahBook();

  return (
    // Screen keeps the header below the safe area, as on Settings.
    <Screen>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[4] }} testID={testID}>
        {/* The column caps the rows at 720 on wide windows (spec §4). Its gutter is 0: the rows keep their phone layout. */}
        <ContentColumn gutter={0} testID={testID ? `${testID}-column` : undefined}>
          <View style={{ gap: theme.space[4], paddingHorizontal: theme.space[4] }}>
            <SettingsHeader
              onBack={() => goBackOr('/settings' as Href)}
              testID={testID ? `${testID}-header` : undefined}
              title={t('reader.sources.title')}
            />
            <View style={{ gap: theme.space[1] + 2 }}>
              <SettingsGroup testID={testID ? `${testID}-group` : undefined}>
                {SOURCES.map((source, index) => (
                  <ListRow
                    key={source.key}
                    onPress={() => {
                      void Linking.openURL(source.url);
                    }}
                    separator={index < SOURCES.length - 1 ? 'line' : undefined}
                    subtitle={[
                      t(`${source.i18n ?? 'reader.sources'}.${source.text ?? source.key}.subtitle` as never),
                      // The edition is read from the installed book row, so the credit names what is on the device.
                      source.seerahBook === true && seerahBook !== undefined ? seerahBook.editionAr : null,
                    ]
                      .filter((part) => part !== null)
                      .join(' · ')}
                    subtitleDirection={source.ltr === true ? 'ltr' : undefined}
                    testID={testID ? `${testID}-${source.key}` : undefined}
                    title={t(`${source.i18n ?? 'reader.sources'}.${source.text ?? source.key}.title` as never)}
                  />
                ))}
              </SettingsGroup>
              <UiText
                style={{ marginHorizontal: theme.space[1] + 2 }}
                testID={testID ? `${testID}-qf-fonts` : undefined}
                tone="muted"
                variant="caption"
              >
                {t('reader.sources.qfFonts')}
              </UiText>
              {/* suncalc is BSD-2-Clause, so its notice ships with the app (ADR 0043). */}
              <UiText
                style={{ marginHorizontal: theme.space[1] + 2 }}
                testID={testID ? `${testID}-suncalc` : undefined}
                tone="muted"
                variant="caption"
              >
                {t('moon.sources.suncalc')}
              </UiText>
            </View>
          </View>
        </ContentColumn>
      </ScrollView>
    </Screen>
  );
}
