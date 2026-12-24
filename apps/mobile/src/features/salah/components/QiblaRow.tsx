import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { type IconName } from '@/shared/ui';

import { SalahLinkRow } from './SalahLinkRow';

const COMPASS: IconName = { ios: 'safari', android: 'explore' };

/**
 * The «اتجاه القبلة» row under the times card: the compass chip, the bearing from true north,
 * and the chevron into the Qibla screen (screens/, #Salah → #Qibla).
 */
export function QiblaRow({
  bearing,
  onPress,
  testID = 'salah-qibla',
}: {
  /** Degrees clockwise from true north. */
  bearing: number;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const degrees = formatNumber(Math.round(bearing), locale);

  return (
    <SalahLinkRow
      icon={COMPASS}
      onPress={onPress}
      subtitle={t('salah.qiblaRow.subtitle', { degrees })}
      testID={testID}
      title={t('salah.qiblaRow.title')}
    />
  );
}
