import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

import { KHATMA_TYPE_ICONS } from '../khatma-type-icons';
import type { KhatmaType } from '../data/model';

const TYPES: readonly KhatmaType[] = ['tilawah', 'review', 'tadabbur', 'listening'];

/** The four khatma types as tiles in a radio group (screens/, #KhatmaForm). Each tile is an icon and a label. */
export function KhatmaTypePicker({
  value,
  onChange,
  testID = 'khatma-type-picker',
}: {
  value: KhatmaType;
  onChange: (type: KhatmaType) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View accessibilityLabel={t('khatma.form.type')} accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: theme.space[2] }}>
      {TYPES.map((type) => {
        const selected = type === value;
        const label = t(`khatma.type.${type}`);
        const ink = selected ? theme.colors.brand : theme.colors.ink;
        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            key={type}
            onPress={() => onChange(type)}
            style={{
              alignItems: 'center',
              backgroundColor: theme.colors.surfaceRaised,
              borderColor: selected ? theme.colors.brand : colors.cardStroke,
              borderRadius: theme.radius.card,
              borderWidth: selected ? 2 : 1,
              flex: 1,
              gap: 6,
              justifyContent: 'center',
              minHeight: 76,
            }}
            testID={`${testID}-${type}`}
          >
            <Icon color={ink} name={KHATMA_TYPE_ICONS[type]} size={22} />
            <UiText tone={selected ? 'brand' : 'ink'} variant="caption" weight={selected ? 600 : 500}>
              {label}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );
}
