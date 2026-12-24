import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { type IconName, V2IconTile } from '@/shared/ui';
import { IndexCard } from '@/shared/ui/IndexCard';

const PENCIL: IconName = { ios: 'pencil', android: 'edit' };

/**
 * The «أدعيتي» card on Duas home (screens/, #DuasHomeV2): the green card row, a pencil icon tile, the title, the count and
 * «على جهازك فقط», and a chevron. The shared index card in its brand tone; its spoken label is the same as before.
 */
export function DuasMineCard({
  count,
  onPress,
  testID = 'duas-mine-card',
}: {
  count: number;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t('duas.home.mineTitle');
  const countLabel = t('duas.home.mineCount', { count, number: formatNumber(count, locale) });
  const caption = `${countLabel} · ${t('duas.home.mineDeviceOnly')}`;

  return (
    <IndexCard
      accessibilityLabel={t('common.a11yPair', { label: t('duas.home.mineEyebrow'), title: `${title}, ${caption}` })}
      chevron
      leading={<V2IconTile icon={PENCIL} onBrand />}
      meta={caption}
      metaSize={12}
      onPress={onPress}
      testID={testID}
      title={title}
      titleSize={21}
      tone="brand"
    />
  );
}
