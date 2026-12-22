import { useEffect } from 'react';
import { tajweedColorNames } from '@quran/design-tokens';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { SheetHeader, UiText } from '@/shared/ui';

import { SheetFrame } from '../components/SheetFrame';
import { SheetScrollView } from '../components/SheetScrollView';
import { useSheet } from '../components/sheet-context';
import { useReaderSettings } from '../settings';
import { TajweedLegendRow } from '../settings/components/TajweedLegendRow';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRIC_PREFIXES, metricId } from '@/features/rewards/data/metrics';

/** Sheet card padding and the row gap, as the legend frame (screens/frames/core/TajweedLegend.html). */
const SHEET_PADDING_H = 18;
const SHEET_PADDING_TOP = 14;
const SHEET_PADDING_BOTTOM = 20;

/** The tajweed colour legend (ADR 0121): one row per rule in the stored colour order, each with its switch, then the data note. */
export function TajweedLegendSheet() {
  const { t } = useTranslation();
  const theme = useTheme();
  const sheet = useSheet();
  useEffect(() => {
    reportOncePerDay(metricId(METRIC_PREFIXES.feature, 'tajweed'));
  }, []);
  const hidden = useReaderSettings((state) => state.tajweedHidden);
  const setTajweedColourShown = useReaderSettings((state) => state.setTajweedColourShown);

  return (
    <SheetFrame grabber="muted" testID="tajweed-legend-sheet">
      <View style={{ paddingHorizontal: SHEET_PADDING_H, paddingTop: SHEET_PADDING_TOP }}>
        <SheetHeader
          closeLabel={t('reader.settings.close')}
          closeTone="track"
          onClose={() => {
            if (sheet === null) {
              router.back();
            } else {
              sheet.close();
            }
          }}
          size="large"
          testID="tajweed-legend"
          title={t('reader.tajweedLegend.title')}
        />
      </View>
      <SheetScrollView
        contentContainerStyle={{
          gap: theme.space[3],
          paddingBottom: SHEET_PADDING_BOTTOM,
          paddingHorizontal: SHEET_PADDING_H,
          paddingTop: theme.space[2],
        }}
        style={{ flex: 1 }}
        testID="tajweed-legend-scroll"
      >
        <View>
          {tajweedColorNames.map((colour) => (
            <TajweedLegendRow
              colour={colour}
              key={colour}
              onShownChange={(shown) => setTajweedColourShown(colour, shown)}
              shown={!hidden.includes(colour)}
              subtitle={t(`reader.tajweedLegend.rows.${colour}.subtitle`)}
              testID={`tajweed-legend-${colour}`}
              title={t(`reader.tajweedLegend.rows.${colour}.title`)}
            />
          ))}
        </View>
        <UiText tone="muted" variant="caption">
          {t('reader.tajweedLegend.note')}
        </UiText>
      </SheetScrollView>
    </SheetFrame>
  );
}
