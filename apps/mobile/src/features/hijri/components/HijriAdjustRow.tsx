import { useTranslation } from 'react-i18next';

import { UiText, V2ListGroup, V2ListRow } from '@/shared/ui';

const ICON = { ios: 'slider.horizontal.3', android: 'tune' } as const;

/**
 * The adjustment entry under the calendar (screens/, #HijriCalendar; v2 list group, calendar tone rose): one row with
 * the current value on its trailing edge.
 */
export function HijriAdjustRow({
  valueLabel,
  onPress,
  testID = 'hijri-adjust-row',
}: {
  /** The current adjustment, already signed and in the locale's digits (for example «+١ يوم»). */
  valueLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <V2ListGroup testID={testID}>
      <V2ListRow
        icon={ICON}
        onPress={onPress}
        testID={`${testID}-press`}
        title={t('hijri.adjust.row')}
        tone="rose"
        trailing={
          <UiText testID={`${testID}-value`} tone="muted" variant="subhead">
            {valueLabel}
          </UiText>
        }
      />
    </V2ListGroup>
  );
}
