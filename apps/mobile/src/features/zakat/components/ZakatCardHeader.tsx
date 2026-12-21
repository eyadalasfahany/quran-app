import { View } from 'react-native';

import { UiText, V2IconTile, type TileIcon } from '@/shared/ui';

/** A card's title row: the icon tile, the title and the card's total (blank until a madhhab is picked). */
export function ZakatCardHeader({ icon, title, total }: { icon: TileIcon; title: string; total: string | null }) {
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
    </View>
  );
}
