import { useState } from 'react';
import { I18nManager, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { PeriodBucket } from '../data/types';

const PLOT_HEIGHT = 100;
const LABEL_GAP = 6;
const LABEL_HEIGHT = 16;
const AXIS_WIDTH = 24;
const NARROW_BAR_WIDTH = 22;
const WIDE_BAR_RATIO = 0.6;
const NARROW_UP_TO = 7;
const BAR_RADIUS = 6;
// The frame draws the current period's bar at 45 % (screens/frames/khatma-account/ReadingStats).
const CURRENT_BAR_OPACITY = 0.45;
// Each power of ten gets these steps: 5, 10, 20, 50, 100, 200, 500, 1000, …
const AXIS_STEPS = [5, 10, 20, 50];

/** The smallest step from the 5, 10, 20, 50 series (times powers of ten) that reaches `value`, at least 5. */
export function niceAxisMax(value: number): number {
  const need = Math.max(value, 1);
  for (let scale = 1; ; scale *= 10) {
    for (const step of AXIS_STEPS) {
      if (step * scale >= need) {
        return step * scale;
      }
    }
  }
}

const round = (value: number) => Number(value.toFixed(2));

// A bar with rounded top corners and square feet; the frame's 6 pt radius, capped by the bar's own size.
function topRoundedBar(x: number, y: number, width: number, height: number): string {
  const r = Math.min(BAR_RADIUS, width / 2, height);
  const [x0, y0, x1, y1, yr] = [round(x), round(y), round(x + width), round(y + height), round(y + r)];
  return `M${x0} ${y1} V${yr} Q${x0} ${y0} ${round(x + r)} ${y0} H${round(x1 - r)} Q${x1} ${y0} ${x1} ${yr} V${y1} Z`;
}

/**
 * Pages per day (or per month) as bars, with the day goal as a dashed gold line (screens/frames/khatma-account/
 * ReadingStats). The plot follows reading direction: the first bucket sits at the start edge. The whole chart is one
 * image with the given label; its parts are hidden from screen readers.
 */
export function PagesBarChart({
  buckets,
  labels,
  goal,
  accessibilityLabel,
  testID = 'pages-bar-chart',
}: {
  buckets: PeriodBucket[];
  /** One label per bucket; an empty string skips the label. */
  labels: string[];
  /** Daily page goal, drawn as a dashed line; only for day buckets. */
  goal?: number;
  accessibilityLabel: string;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const [plotWidth, setPlotWidth] = useState(0);
  const count = buckets.length;
  const slot = count > 0 ? plotWidth / count : 0;
  const barWidth = count <= NARROW_UP_TO ? NARROW_BAR_WIDTH : slot * WIDE_BAR_RATIO;
  const showGoal = goal !== undefined && goal > 0 && buckets[0]?.kind === 'day';
  const goalValue = showGoal ? goal : 0;
  const peak = buckets.reduce((highest, bucket) => Math.max(highest, bucket.pages), 0);
  const axisMax = niceAxisMax(Math.max(peak, goalValue, 1));
  const toY = (pages: number) => PLOT_HEIGHT - (pages / axisMax) * PLOT_HEIGHT;
  const totalHeight = PLOT_HEIGHT + LABEL_GAP + LABEL_HEIGHT;
  const rtl = I18nManager.isRTL;

  const axisLabels: { key: string; value: number; y: number; tone: 'muted' | 'goldInk' }[] = [
    { key: 'max', value: axisMax, y: 0, tone: 'muted' },
    ...(showGoal ? [{ key: 'goal', value: goal ?? 0, y: toY(goal ?? 0), tone: 'goldInk' as const }] : []),
    { key: 'zero', value: 0, y: PLOT_HEIGHT, tone: 'muted' },
  ];

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      style={{ flexDirection: 'row', gap: 8 }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setPlotWidth(event.nativeEvent.layout.width)}
        style={{ flex: 1, height: totalHeight }}
        testID={`${testID}-plot`}
      >
        {plotWidth > 0 ? (
          <Svg height={PLOT_HEIGHT} style={{ position: 'absolute', start: 0, top: 0 }} width={plotWidth}>
            <Line stroke={theme.colors.line} strokeWidth={theme.stroke.hairline} x1={0} x2={plotWidth} y1={0} y2={0} />
            <Line
              stroke={theme.colors.lineStrong}
              strokeWidth={theme.stroke.hairline}
              x1={0}
              x2={plotWidth}
              y1={PLOT_HEIGHT}
              y2={PLOT_HEIGHT}
            />
            {showGoal ? (
              <Line
                stroke={theme.colors.goldOnBrandSurface}
                strokeDasharray={[4, 3]}
                strokeWidth={1.5}
                x1={0}
                x2={plotWidth}
                y1={toY(goalValue)}
                y2={toY(goalValue)}
              />
            ) : null}
            {buckets.map((bucket, index) => {
              if (bucket.pages <= 0) {
                return null;
              }
              const logicalX = index * slot + (slot - barWidth) / 2;
              const x = rtl ? plotWidth - logicalX - barWidth : logicalX;
              const height = (bucket.pages / axisMax) * PLOT_HEIGHT;
              return (
                <Path
                  d={topRoundedBar(x, PLOT_HEIGHT - height, barWidth, height)}
                  fill={theme.colors.brand}
                  key={`${bucket.key}-${index}`}
                  opacity={bucket.isCurrent ? CURRENT_BAR_OPACITY : 1}
                />
              );
            })}
          </Svg>
        ) : null}
        <View style={{ height: LABEL_HEIGHT, left: 0, position: 'absolute', right: 0, top: PLOT_HEIGHT + LABEL_GAP }}>
          {labels.map((text, index) =>
            text === '' ? null : (
              <View
                key={`label-${index}`}
                style={{ alignItems: 'center', position: 'absolute', start: index * slot, top: 0, width: slot }}
              >
                <UiText
                  align="center"
                  tone={buckets[index]?.isCurrent ? 'ink' : 'muted'}
                  variant="label"
                  weight={buckets[index]?.isCurrent ? 700 : 400}
                >
                  {text}
                </UiText>
              </View>
            ),
          )}
        </View>
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ height: totalHeight, width: AXIS_WIDTH }}
      >
        {axisLabels.map((axis) => (
          <UiText
            key={axis.key}
            style={{ position: 'absolute', start: 0, top: axis.y - 8 }}
            tone={axis.tone}
            variant="label"
            weight={400}
          >
            {formatNumber(axis.value, locale)}
          </UiText>
        ))}
      </View>
    </View>
  );
}
