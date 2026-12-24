import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { SceneBand, SceneHeader, Screen } from '@/shared/ui';

import { SavedHadithList } from '../components/SavedHadithList';
import { useSavedHadithItems } from '../personal';
import { savedItemHref } from '../saved-row-data';
import { hadithHref } from '../routes';

/** Saved hadith, newest first (frames HadithCollSaved, HadithCollSavedEmpty, HadithCollSavedUnverified). */
export function HadithSavedScreen({ testID = 'screen-hadith-saved' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasItems = useSavedHadithItems().length > 0;

  const list = (
    <SavedHadithList
      onEmptyAction={() => router.replace(hadithHref.home)}
      onOpen={(item) => router.push(savedItemHref(item))}
      testID={testID}
    />
  );

  return (
    <Screen testID={testID}>
      <SceneBand />
      <ContentColumn gutter={theme.size.gutterHome}>
        <View style={{ flex: 1, gap: theme.space[4] }}>
          <SceneHeader leadingLabel={t('hadith.back')} onLeading={() => goBackOr(hadithHref.home)} testID="hadith-list-header" title={t('hadith.saved.title')} />
          {/* The empty state is centred outside the scroll view; the list scrolls. */}
          {hasItems ? (
            <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ gap: theme.space[3], paddingBottom: theme.space[8] }}>{list}</ScrollView>
          ) : (
            list
          )}
        </View>
      </ContentColumn>
    </Screen>
  );
}
