import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import { NamesSourceLink } from './NamesSourceLink';

/** The name's source card (frame «AsmaaDetailV2»): «المصدر» in gold, the list's source line, the explanation's author and book, and the name's note, when it has them. */
export function NameSourceBlock({
  sourceLabel,
  note,
  meaningSource = null,
  onSourcePress,
  testID = 'name-source-block',
}: {
  sourceLabel: string;
  note: string | null;
  meaningSource?: string | null;
  onSourcePress?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 6, paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <UiText accessibilityRole="header" style={{ color: theme.colors.goldInk }} variant="subhead" weight={600}>
        {t('names.detail.sourceHeading')}
      </UiText>
      <NamesSourceLink label={sourceLabel} onPress={onSourcePress} testID={`${testID}-source`} variant="body" />
      {meaningSource ? (
        <UiText testID={`${testID}-meaning`} variant="body">
          {t('names.detail.meaningSource', { source: meaningSource })}
        </UiText>
      ) : null}
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </V2Card>
  );
}
