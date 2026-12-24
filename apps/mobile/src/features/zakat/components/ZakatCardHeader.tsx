import type { ReactNode } from 'react';
import { View } from 'react-native';

import { UiText, V2IconTile, type TileIcon } from '@/shared/ui';

/**
 * A card's title row: the icon tile, the title, the card's total (blank until a madhhab is picked) and an optional
 * trailing control at the row's end (the currency chip on the al-Fitr value card).
 */
export function ZakatCardHeader({
  icon,
  title,
  total,
  trailing,
}: {
  icon: TileIcon;
  title: string;
  total: string | null;
  trailing?: ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
      <V2IconTile icon={icon} />
      <UiText style={{ flex: 1 }} variant="displaySm">
        {title}
      </UiText>
      {total === null ? null : (
        <UiText variant="subhead" weight={600}>
          {total}
        </UiText>
      )}
      {trailing}
    </View>
  );
}
