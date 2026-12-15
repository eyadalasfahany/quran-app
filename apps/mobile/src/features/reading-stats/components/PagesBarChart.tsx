import { useState } from 'react';
import { I18nManager, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { PeriodBucket } from '../data/types';

// The frame's plot is 120 pt tall (screens/frames/redesign-v2/ReadingStatsV2: the 128 pt baseline less the 8 pt top line).
const PLOT_HEIGHT = 120;
const LABEL_GAP = 6;
const LABEL_HEIGHT = 16;
// A label is wider than a month bar's slot, so «٣٠» and «١٢» stay on one line; it is centred on its bar.
export const LABEL_WIDTH = 32;
const NARROW_BAR_WIDTH = 24;
const WIDE_BAR_RATIO = 0.6;
const NARROW_UP_TO = 7;
const BAR_RADIUS = 7;
// The gold bars' gradient id; one chart per screen, so one id is enough.
const BAR_GRADIENT_ID = 'pages-bar-gold';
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
 * Pages per day (or per month) as bars, with the day goal as a dashed gold line (screens/frames/redesign-v2/
 * ReadingStatsV2), with no axis numbers: the legend above names the goal. Past bars are a gold gradient; the current period's bar is brand green. The plot follows reading direction: the first bucket sits at the start edge. The whole chart is one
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

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setPlotWidth(event.nativeEvent.layout.width)}
        style={{ height: totalHeight }}
        testID={`${testID}-plot`}
      >
        {plotWidth > 0 ? (
          <Svg height={PLOT_HEIGHT} style={{ position: 'absolute', start: 0, top: 0 }} width={plotWidth}>
            <Defs>
              <LinearGradient id={BAR_GRADIENT_ID} x1={0} x2={0} y1={0} y2={1}>
                <Stop offset={0} stopColor={theme.colors.goldBright} />
                <Stop offset={1} stopColor={theme.colors.gold} />
              </LinearGradient>
            </Defs>
            <Line
              stroke={theme.colors.cardStroke}
              strokeDasharray={[2, 4]}
              strokeWidth={theme.stroke.hairline}
              x1={0}
              x2={plotWidth}
              y1={0}
              y2={0}
            />
            <Line
              stroke={theme.colors.cardStroke}
              strokeWidth={theme.stroke.hairline}
              x1={0}
              x2={plotWidth}
              y1={PLOT_HEIGHT}
              y2={PLOT_HEIGHT}
            />
            {showGoal ? (
              <Line
                stroke={theme.colors.gold}
                strokeDasharray={[5, 5]}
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
                  fill={bucket.isCurrent ? theme.colors.brand : `url(#${BAR_GRADIENT_ID})`}
                  key={`${bucket.key}-${index}`}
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
                style={{
                  alignItems: 'center',
                  position: 'absolute',
                  start: index * slot + slot / 2 - LABEL_WIDTH / 2,
                  top: 0,
                  width: LABEL_WIDTH,
                }}
                testID={`${testID}-label-${index}`}
              >
                <UiText
                  align="center"
                  numberOfLines={1}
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
    </View>
  );
}
