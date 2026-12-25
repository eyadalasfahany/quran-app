import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { IconButton, spokenComma, ToggleRow, useContrastColors } from '@/shared/ui';

import type { MuhasabaChoice, MuhasabaItem } from '../data/items';
import type { MuhasabaTable } from '../data/settings';
import { itemLabel } from '../labels';

const DOWN = { ios: 'chevron.down', android: 'keyboard_arrow_down' } as const;
const UP = { ios: 'chevron.up', android: 'keyboard_arrow_up' } as const;

/**
 * One group of deeds on the choices screen (frame «MuhasabaSetup»): a switch for the whole group, and an arrow that shows
 * its deeds, each with its own switch. The group is on while any of its deeds is.
 */
export function MuhasabaChoiceRow({
  choice,
  items,
  off,
  table,
  onChange,
  testID = `muhasaba-choice-${choice}`,
}: {
  choice: MuhasabaChoice;
  items: readonly MuhasabaItem[];
  off: readonly string[];
  table: MuhasabaTable | null;
  onChange: (keys: string[], on: boolean) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const strokeColor = useContrastColors().cardStroke;
  const [open, setOpen] = useState(false);
  const name = t(`muhasaba.choices.${choice}`);
  const on = items.filter((item) => !off.includes(item.key));
  const deeds = t('muhasaba.setup.deeds', { count: on.length, formatted: formatNumber(on.length, locale) });

  return (
    <View>
      <ToggleRow
        accessory={
          items.length > 1 ? (
            <IconButton icon={open ? UP : DOWN} iconSize={18} label={t(open ? 'muhasaba.setup.hide' : 'muhasaba.setup.show', { name })} onPress={() => setOpen(!open)} testID={`${testID}-more`} tone="muted" />
          ) : undefined
        }
        onValueChange={(value) => onChange(items.map((item) => item.key), value)}
        subtitle={choice === 'friday' ? [deeds, t('muhasaba.setup.fridayOnly')].join(spokenComma(locale)) : deeds}
        testID={testID}
        title={name}
        value={on.length > 0}
      />
      {open
        ? items.map((item) => (
            <View key={item.key} style={{ borderTopColor: strokeColor, borderTopWidth: theme.stroke.hairline, paddingStart: theme.space[4] }}>
              <ToggleRow
                onValueChange={(value) => onChange([item.key], value)}
                subtitle={choice === 'prayers' ? t(`muhasaba.groups.${item.group}`) : undefined}
                testID={`${testID}-${item.key}`}
                title={itemLabel(t, item, table)}
                value={!off.includes(item.key)}
              />
            </View>
          ))
        : null}
    </View>
  );
}
