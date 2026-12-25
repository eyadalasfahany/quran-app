import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, spokenComma, ThemedSwitch, UiText, V2Card } from '@/shared/ui';

import { MUHASABA_GROUPS, type MuhasabaChoice, type MuhasabaItem } from '../data/items';
import type { MuhasabaTable } from '../data/settings';
import { itemLabel } from '../labels';
import { MuhasabaChoicePanel } from './MuhasabaChoicePanel';

const DOWN: IconName = { ios: 'chevron.down', android: 'keyboard_arrow_down' };
const UP: IconName = { ios: 'chevron.up', android: 'keyboard_arrow_up' };

/**
 * One group of deeds on the choices screen (frame «MuhasabaSetupOpen»): a card with a switch for the whole group. Its name
 * opens the deeds in bordered panels, one per prayer for the prayers, each deed with its own tick. The group is on while
 * any of its deeds is.
 */
export function MuhasabaChoiceCard({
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
  const { colors } = theme;
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const name = t(`muhasaba.choices.${choice}`);
  const on = items.filter((item) => !off.includes(item.key));
  const deeds = t('muhasaba.setup.deeds', { count: on.length, formatted: formatNumber(on.length, locale) });
  const line = choice === 'friday' ? [deeds, t('muhasaba.setup.fridayOnly')].join(spokenComma(locale)) : deeds;
  const expandable = items.length > 1;
  // The prayers are 16 deeds with the same names again and again, so each prayer gets its own panel.
  const panels =
    choice === 'prayers'
      ? MUHASABA_GROUPS.map((group) => ({ title: t(`muhasaba.groups.${group}`), items: items.filter((item) => item.group === group) })).filter((panel) => panel.items.length > 0)
      : [{ title: undefined, items }];

  return (
    <V2Card style={{ padding: 0 }} testID={`${testID}-card`}>
      <View style={{ alignItems: 'center', flexDirection: 'row', paddingEnd: theme.space[4] }}>
        <Pressable
          accessibilityLabel={[name, line].join(spokenComma(locale))}
          accessibilityRole={expandable ? 'button' : undefined}
          accessibilityState={expandable ? { expanded: open } : undefined}
          disabled={!expandable}
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [
            { alignItems: 'center', flex: 1, flexDirection: 'row', gap: theme.space[2], minHeight: 64, paddingEnd: theme.space[3], paddingStart: theme.space[4], paddingVertical: 10 },
            pressed ? { opacity: theme.opacity.pressed } : null,
          ]}
          testID={`${testID}-more`}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <UiText variant="headline" weight={600}>
              {name}
            </UiText>
            <UiText tone="muted" variant="caption">
              {line}
            </UiText>
          </View>
          {expandable ? <Icon color={open ? colors.goldInk : colors.inkMuted} name={open ? UP : DOWN} size={18} /> : null}
        </Pressable>
        <ThemedSwitch label={name} onValueChange={(value) => onChange(items.map((item) => item.key), value)} testID={testID} value={on.length > 0} />
      </View>
      {open ? (
        <View style={{ gap: theme.space[2], paddingBottom: theme.space[3], paddingHorizontal: theme.space[3] }}>
          {panels.map((panel, index) => (
            <MuhasabaChoicePanel
              deeds={panel.items.map((item) => ({ key: item.key, label: itemLabel(t, item, table), on: !off.includes(item.key) }))}
              key={panel.title ?? index}
              onChange={(key, value) => onChange([key], value)}
              testID={testID}
              title={panel.title}
            />
          ))}
        </View>
      ) : null}
    </V2Card>
  );
}
