import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { SIBHA_COUNTER_HEIGHT_RATIO, SIBHA_RING_SIZE, sibhaString } from '../data/ring-layout';
import { SibhaBeads } from './SibhaBeads';

// The count in the frame: 96 pt on a 108 pt line at the 300 box (SibhaV2), scaled with the string.
const COUNT_SIZE = 96;
const COUNT_LINE = 108;

/**
 * The misbaha's counter (screens/, #Sibha, SibhaV2): the bead string around the count in IBM Plex Sans Arabic. Under the
 * count, «من ١٠٠» when a target is set, and «· الدورة ٢» after a completed round. Without a target the line is empty and
 * only the count shows. The whole counter is one button with its value, so a screen reader hears the count and can reset
 * it. `size` is the bead box's side; the counter is taller by SIBHA_COUNTER_HEIGHT_RATIO, for the imam bead and tassel
 * below the string (ADR 0036).
 */
export function SibhaCounter({
  count,
  target,
  rounds = 0,
  onTap,
  onReset,
  size = SIBHA_RING_SIZE,
  testID = 'sibha-counter',
}: {
  count: number;
  target: number | null;
  rounds?: number;
  onTap: () => void;
  onReset: () => void;
  size?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const countSize = Math.round((COUNT_SIZE * size) / SIBHA_RING_SIZE);
  const countLineHeight = Math.round((COUNT_LINE * size) / SIBHA_RING_SIZE);
  const current = formatNumber(count, locale);
  const shownRounds = target === null ? 0 : rounds;
  const valueText = (() => {
    if (target === null) {
      return t('sibha.counter.plain', { current });
    }
    const total = formatNumber(target, locale);
    return shownRounds > 0
      ? t('sibha.counter.valueRound', { current, round: formatNumber(shownRounds, locale), total })
      : t('sibha.counter.value', { current, total });
  })();
  const targetLine =
    target === null
      ? null
      : [
          t('sibha.counter.ofTarget', { total: formatNumber(target, locale) }),
          shownRounds > 0 ? t('sibha.rounds', { round: formatNumber(shownRounds, locale) }) : null,
        ]
          .filter(Boolean)
          .join(' · ');

  return (
    <Pressable
      accessibilityActions={[{ label: t('sibha.reset'), name: 'reset' }]}
      accessibilityHint={t('sibha.counter.hint')}
      accessibilityLabel={t('sibha.counter.label')}
      accessibilityRole="button"
      accessibilityValue={{ text: valueText }}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'reset') {
          onReset();
        }
      }}
      onPress={onTap}
      style={{ height: size * SIBHA_COUNTER_HEIGHT_RATIO, width: size }}
      testID={testID}
    >
      <SibhaBeads {...sibhaString(target)} count={count} size={size} testID={`${testID}-beads`} />
      <View
        style={{
          alignItems: 'center',
          height: size,
          justifyContent: 'center',
          left: 0,
          position: 'absolute',
          top: 0,
          width: size,
        }}
      >
        <UiText
          align="center"
          importantForAccessibility="no"
          style={{ color: theme.name === 'dark' ? colors.ink : colors.brand, fontSize: countSize, lineHeight: countLineHeight }}
          testID={`${testID}-count`}
          variant="body"
          weight={600}
        >
          {current}
        </UiText>
        {targetLine === null ? null : (
          <UiText
            align="center"
            importantForAccessibility="no"
            style={{ fontSize: 13, lineHeight: 32 }}
            testID={`${testID}-target`}
            tone="muted"
            variant="body"
          >
            {targetLine}
          </UiText>
        )}
      </View>
    </Pressable>
  );
}
