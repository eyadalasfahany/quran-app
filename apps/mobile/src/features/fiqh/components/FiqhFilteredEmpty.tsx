// The answer of a filtered question whose sources had no text (frame FiqhFilteredEmpty, ADR 0114): which sources were
// searched, a line per branch with no text, the note that the other sources may have it, and «ابحث في كل المصادر».
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import type { FiqhBranch } from '../api/fiqh-api';

export function FiqhFilteredEmpty({
  branches,
  onSearchAll,
  searchAllDisabled = false,
  testID = 'fiqh-filtered-empty',
}: {
  /** The branches the answer lists, all with no text. */
  branches: FiqhBranch[];
  onSearchAll?: () => void;
  searchAllDisabled?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // The branch names as the frame joins them: «الحنفية والفتاوى»; three or more are a list with commas.
  const names = branches.map((branch) => t(branch === 'fatwas' ? 'fiqh.filtered.fatwas' : `fiqh.branch.${branch}`));
  const joined =
    names.length === 2
      ? t('fiqh.filtered.pair', { first: names[0] ?? '', second: names[1] ?? '' })
      : names.join(t('fiqh.narrowed.separator'));

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.filtered.searched', { sources: joined })}
      </UiText>

      <View style={{ gap: theme.space[3] }}>
        {branches.map((branch) => (
          <View key={branch} style={{ gap: theme.space[1] }} testID={`${testID}-${branch}`}>
            <UiText accessibilityRole="header" tone="brand" variant="subhead" weight={700}>
              {t(branch === 'fatwas' ? 'fiqh.filtered.fatwas' : `fiqh.branch.${branch}`)}
            </UiText>
            <UiText style={{ lineHeight: 20 }} tone="muted" variant="subhead" weight={400}>
              {t('fiqh.filtered.noText')}
            </UiText>
          </View>
        ))}
      </View>

      <UiText style={{ lineHeight: 19 }} tone="muted" variant="caption" weight={400}>
        {t('fiqh.filtered.none')}
      </UiText>

      {onSearchAll ? (
        <Button
          disabled={searchAllDisabled}
          label={t('fiqh.filtered.searchAll')}
          onPress={onSearchAll}
          testID={`${testID}-search-all`}
          variant="secondary"
        />
      ) : null}
    </View>
  );
}
