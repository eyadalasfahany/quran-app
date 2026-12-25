import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';

import type { MuhasabaDayView } from '../data/day';
import type { MuhasabaItem } from '../data/items';
import type { MuhasabaTable } from '../data/settings';
import { autoNote, deedLink } from '../deed-links';
import { countText, itemAbout, itemLabel } from '../labels';
import { MuhasabaAboutSheet } from './MuhasabaAboutSheet';
import { MuhasabaCheckRow } from './MuhasabaCheckRow';
import { MuhasabaSection } from './MuhasabaSection';

/** The sections open on arrival: the first unfinished one, and Friday's own. Ticking never closes one under the finger. */
function openOnArrival(day: MuhasabaDayView): string[] {
  const next = day.sections.find((section) => section.group !== 'friday' && section.done < section.items.length);
  return [...(day.friday ? ['friday'] : []), ...(next === undefined ? [] : [next.group])];
}

/**
 * The deeds of one day in their sections. Mount it with the date as its key, so another day opens on its own sections.
 * The links to the Azkar and duas show on today alone: on a day gone by there is only the tick to correct.
 */
export function MuhasabaDay({
  day,
  isToday,
  table,
  totals,
  available,
  onChange,
}: {
  day: MuhasabaDayView;
  isToday: boolean;
  table: MuhasabaTable | null;
  totals: ReadonlyMap<string, number>;
  available: { azkar: boolean; duas: boolean };
  onChange: (itemKey: string, done: boolean) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  // The sheet keeps its deed while it slides away.
  const [about, setAbout] = useState<{ item: MuhasabaItem; visible: boolean } | null>(null);
  const [open, setOpen] = useState<readonly string[]>(() => openOnArrival(day));

  return (
    <View style={{ gap: theme.space[3] }}>
      {day.sections.map((section) => (
        <MuhasabaSection
          complete={section.done === section.items.length}
          countLabel={countText(t, section.done, section.items.length, locale)}
          gold={section.group === 'friday'}
          key={section.group}
          onToggle={() => setOpen((groups) => (groups.includes(section.group) ? groups.filter((group) => group !== section.group) : [...groups, section.group]))}
          open={open.includes(section.group)}
          testID={`muhasaba-${section.group}`}
          title={t(`muhasaba.groups.${section.group}`)}
        >
          {section.items.map((item) => {
            const link = isToday && !item.done ? deedLink(item.key, totals, available) : null;
            return (
              <MuhasabaCheckRow
                about={{ label: t('muhasaba.about.button', { name: itemLabel(t, item, table, day.date) }), onPress: () => setAbout({ item, visible: true }) }}
                action={link === null ? undefined : { label: t(`muhasaba.${link.verb}`), onPress: () => router.push(link.href) }}
                done={item.done}
                key={item.key}
                label={itemLabel(t, item, table, day.date)}
                note={item.auto ? t(`muhasaba.${autoNote(item.key)}`) : undefined}
                onChange={(done) => onChange(item.key, done)}
                testID={`muhasaba-item-${item.key}`}
              />
            );
          })}
        </MuhasabaSection>
      ))}
      {about ? (
        <MuhasabaAboutSheet
          group={t(`muhasaba.groups.${about.item.group}`)}
          onDismiss={() => setAbout({ ...about, visible: false })}
          text={itemAbout(t, about.item, table)}
          title={itemLabel(t, about.item, table, day.date)}
          visible={about.visible}
        />
      ) : null}
    </View>
  );
}
