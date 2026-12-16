import { destinations, type Destination } from '@/core/layout/destinations';
import type { IconName } from '@/shared/ui';
import type { V2Tone } from '@/shared/ui/v2-tone';

import type { TabIntroId } from './tab-intro-state';

/** One row's icon and its Redesign v2 tone (the tile fill and ink, ADR 0116). */
export type TabIntroRowSpec = readonly [IconName, V2Tone];
export type TabIntroRowDef = { icon: IconName; tone: V2Tone; titleKey: string; lineKey: string };
export type TabIntroDef = {
  id: TabIntroId;
  icon: IconName;
  titleKey: string;
  lineKey: string;
  rows: readonly [TabIntroRowDef, TabIntroRowDef, TabIntroRowDef];
};

/** The tab's own icon, as the tab bar draws it (ADR 0119). */
function tabIcon(name: Destination['name']): IconName {
  const destination = destinations.find((item) => item.name === name);
  if (destination === undefined) {
    throw new Error(`Unknown destination ${name}`);
  }
  return { ios: destination.symbol, android: destination.androidIcon };
}

/** One intro: the tab's icon, its name and line, and three rows. `key` is the segment under `onboarding.tabIntro`. */
function tabIntro(
  id: TabIntroId,
  key: string,
  destination: Destination['name'],
  rows: readonly [TabIntroRowSpec, TabIntroRowSpec, TabIntroRowSpec],
): TabIntroDef {
  const base = `onboarding.tabIntro.${key}`;
  const row = (index: 0 | 1 | 2): TabIntroRowDef => ({
    icon: rows[index][0],
    tone: rows[index][1],
    titleKey: `${base}.rows.${index}.title`,
    lineKey: `${base}.rows.${index}.line`,
  });
  return {
    id,
    icon: tabIcon(destination),
    titleKey: `${base}.title`,
    lineKey: `${base}.line`,
    rows: [row(0), row(1), row(2)],
  };
}

// The row icons are SF Symbols on iOS and Material names on Android. Each intro's rows point at the screen's own parts,
// and take the tones of its frame (screens/frames/redesign-v2/TabIntroV2{Home,Mushaf,MyQuran,Listen,Menu}).
export const TAB_INTROS: Record<TabIntroId, TabIntroDef> = {
  home: tabIntro('home', 'home', '(home)', [
    [{ ios: 'arrow.uturn.backward', android: 'history' }, 'green'],
    [{ ios: 'checkmark.circle', android: 'check_circle' }, 'neutral'],
    [{ ios: 'sparkles', android: 'auto_awesome' }, 'gold'],
  ]),
  mushaf: tabIntro('mushaf', 'mushaf', '(mushaf)', [
    [{ ios: 'list.bullet', android: 'format_list_bulleted' }, 'green'],
    [{ ios: 'magnifyingglass', android: 'search' }, 'blue'],
    [{ ios: 'rectangle.split.2x1', android: 'vertical_split' }, 'neutral'],
  ]),
  'my-quran': tabIntro('my-quran', 'myQuran', '(my-quran)', [
    [{ ios: 'bookmark', android: 'bookmark' }, 'gold'],
    [{ ios: 'pencil', android: 'edit' }, 'rose'],
    [{ ios: 'checkmark.circle', android: 'check_circle' }, 'neutral'],
  ]),
  listen: tabIntro('listen', 'listen', '(listen)', [
    [{ ios: 'person', android: 'person' }, 'green'],
    [{ ios: 'waveform', android: 'graphic_eq' }, 'blue'],
    [{ ios: 'arrow.down.circle', android: 'download' }, 'neutral'],
  ]),
  menu: tabIntro('menu', 'menu', '(menu)', [
    [{ ios: 'moon.stars', android: 'mosque' }, 'gold'],
    [{ ios: 'circle.dotted', android: 'scatter_plot' }, 'gold'],
    [{ ios: 'quote.opening', android: 'format_quote' }, 'blue'],
  ]),
};
