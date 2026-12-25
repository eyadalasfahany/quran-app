import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';
import { useCentredSelection } from '@/shared/ui/useCentredSelection';

import type { GuideStepKey } from '../data/keys';
import { GUIDE_STEPS, type GuidePart } from '../data/steps';

/**
 * The step strip (screens/frames/prayer-guide, ADR 0101): every step of the part as a numbered chip, so any step can be
 * reached in one tap. The selected chip scrolls to the middle when `index` changes, so its neighbours show on both sides
 * in Arabic and English alike (scroll offsets and chip positions are both measured from the content's left edge).
 */
export function PrayerGuideStepStrip({
  part,
  index,
  onSelect,
  items,
  label,
  numbered = true,
  testID = 'prayer-guide-step-strip',
}: {
  part: GuidePart;
  index: number;
  onSelect: (index: number) => void;
  /** Chips to show instead of the part's built-in steps (the أحكام topics come from the installed pack). */
  items?: readonly { key: string; title: string }[];
  /** The strip's accessibility label; defaults to the part's («خطوات الصلاة»). The worship guide passes its tab's. */
  label?: string;
  /** False when the chips are separate things, not steps in order (النوافل). */
  numbered?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const chipItems =
    items ?? GUIDE_STEPS[part].map((step) => ({ key: step.id, title: t(`prayerGuide.steps.${step.id as GuideStepKey}.title`) }));
  const theme = useTheme();
  const locale = useLocale();
  const { onItemLayout, scrollProps } = useCentredSelection(index);

  // The tablist role sits on a wrapper: a ScrollView does not pass its accessibility props to the native scroll view.
  return (
    <View
      accessibilityLabel={label ?? t('prayerGuide.stepsLabel', { part: t(`prayerGuide.parts.${part}`) })}
      accessibilityRole="tablist"
      style={{ flexGrow: 0, flexShrink: 0 }}
      testID={testID}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, gap: 8, paddingHorizontal: theme.space[4], paddingVertical: theme.space[1] }}
        horizontal
        showsHorizontalScrollIndicator={false}
        testID={`${testID}-scroll`}
        {...scrollProps}
      >
        {chipItems.map(({ key, title }, i) => {
          const selected = i === index;
          const number = formatNumber(i + 1, locale);
          return (
            <Pressable
              accessibilityLabel={numbered ? `${number} ${title}` : title}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hitSlop={{ top: 4, bottom: 4 }}
              key={key}
              onLayout={onItemLayout(i)}
              onPress={() => onSelect(i)}
              style={({ pressed }) => ({
                alignItems: 'center',
                backgroundColor: selected ? theme.colors.brandSurface : theme.colors.fillTrack,
                borderRadius: theme.radius.pill,
                flexDirection: 'row',
                gap: 6,
                height: 36,
                opacity: pressed ? theme.opacity.pressed : 1,
                paddingHorizontal: 14,
              })}
              testID={`${testID}-${i}`}
            >
              {numbered ? (
                <UiText style={{ fontSize: 14, opacity: 0.7 }} tone={selected ? 'onBrandSurface' : 'ink'}>
                  {number}
                </UiText>
              ) : null}
              <UiText
                style={{ fontSize: 14 }}
                tone={selected ? 'onBrandSurface' : 'ink'}
                weight={selected ? 600 : 500}
              >
                {title}
              </UiText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
