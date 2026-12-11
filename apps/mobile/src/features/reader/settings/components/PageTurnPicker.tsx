import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/ui';

import type { MushafPageTurn } from '../../settings-model';
import { PageTurnPreviewCard } from './PageTurnPreviewCard';

export function PageTurnPicker({
  value,
  onApply,
  testID = 'reader-page-turn-picker',
}: {
  value: MushafPageTurn;
  onApply: (next: MushafPageTurn) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [draft, setDraft] = useState<MushafPageTurn>(value);

  const dirty = draft !== value;

  return (
    <View accessibilityRole="radiogroup" style={{ gap: theme.space[3] }} testID={testID}>
      <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
        <PageTurnPreviewCard
          kind="vertical"
          onPress={() => setDraft('vertical')}
          selected={draft === 'vertical'}
          testID={`${testID}-vertical`}
        />
        <PageTurnPreviewCard
          kind="horizontal"
          onPress={() => setDraft('horizontal')}
          selected={draft === 'horizontal'}
          testID={`${testID}-horizontal`}
        />
      </View>
      <Button
        disabled={!dirty}
        label={t('reader.settings.pageTurnApply')}
        onPress={() => onApply(draft)}
        stretch
        testID={`${testID}-apply`}
        variant="primary"
      />
    </View>
  );
}