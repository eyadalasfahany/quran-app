import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { QuranText, UiText, V2Card } from '@/shared/ui';

import type { NameReference } from '../data/model';

export function NameReferenceRow({
  reference,
  onPress,
  testID = 'name-reference-row',
}: {
  reference: NameReference;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (!reference.verseTextUthmani) {
    return null;
  }

  return (
    <V2Card
      accessibilityLabel={t('names.detail.openVerse', { verseKey: reference.verseKey })}
      onPress={onPress}
      style={{ gap: theme.space[2] }}
      testID={testID}
    >
      <UiText tone="muted" variant="caption">
        {reference.verseKey}
      </UiText>
      <QuranText variant="quranResult">{reference.verseTextUthmani}</QuranText>
    </V2Card>
  );
}
