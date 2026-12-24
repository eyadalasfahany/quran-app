import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { SceneHeader } from '@/shared/ui';

import { hadithHref } from '../routes';

import { HadithStateView } from './HadithStateView';

/**
 * What a browse screen shows before its content is known: the loading skeleton, or the not-found state for a
 * collection, book, chapter or hadith that is not in the device's packs. Always keeps a back button.
 */
export function HadithBrowseFallback({
  kind,
  onBack,
  testID = 'hadith-browse-fallback',
}: {
  kind: 'loading' | 'notFound';
  onBack: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ flex: 1, gap: theme.space[4] }} testID={testID}>
      <SceneHeader leadingLabel={t('hadith.back')} onLeading={onBack} testID="hadith-list-header" />
      <HadithStateView kind={kind} onAction={() => router.replace(hadithHref.home)} testID={`${testID}-state`} />
    </View>
  );
}
