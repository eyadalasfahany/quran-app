import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2PillButton } from '@/shared/ui';

/**
 * Previous and next name (frame «AsmaaDetailV2»): two full-width pills, next filled (brand, gold in dark). A missing
 * neighbour (the first or the 99th name) leaves its pill out.
 */
export function NamePager({
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  testID = 'name-pager',
}: {
  onPrevious: () => void;
  onNext: () => void;
  hasPrevious: boolean;
  hasNext: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const tone = theme.name === 'dark' ? 'gold' : 'brand';

  return (
    <View style={{ flexDirection: 'row', gap: 10 }} testID={testID}>
      {hasPrevious ? (
        <View style={{ flex: 1 }}>
          <V2PillButton chevron={false} fullWidth label={t('names.detail.previous')} onPress={onPrevious} testID={`${testID}-previous`} tone="plain" />
        </View>
      ) : null}
      {hasNext ? (
        <View style={{ flex: 1 }}>
          <V2PillButton fullWidth label={t('names.detail.next')} onPress={onNext} testID={`${testID}-next`} tone={tone} />
        </View>
      ) : null}
    </View>
  );
}
