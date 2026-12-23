import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { Chip } from '@/shared/ui/Chip';
import { useStartAlignedScroll } from '@/shared/ui/useStartAlignedScroll';
import { STAT_METRICS, type StatMetric } from '../stats/metric-series';

/** The metric chips above the chart: pages, reading time, listening and tasbih. Scrolls sideways when they do not fit. */
export function MetricChips({
  value,
  onChange,
  testID = 'metric-chips',
}: {
  value: StatMetric;
  onChange: (metric: StatMetric) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const startAligned = useStartAlignedScroll();

  return (
    <ScrollView
      {...HIDDEN_SCROLL_INDICATORS}
      contentContainerStyle={{ paddingHorizontal: theme.space[4] }}
      horizontal
      // To the card's edges: the row cancels the card's padding and pads its content by the same amount.
      style={{ flexGrow: 0, marginHorizontal: -theme.space[4] }}
      testID={testID}
      {...startAligned}
    >
      <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
        {STAT_METRICS.map((metric) => (
          <Chip
            key={metric}
            label={t(`myQuran.dashboard.metric.${metric}`)}
            onPress={() => onChange(metric)}
            role="radio"
            selected={metric === value}
            size="sm"
            testID={`${testID}-${metric}`}
            variant="outlined"
          />
        ))}
      </View>
    </ScrollView>
  );
}
