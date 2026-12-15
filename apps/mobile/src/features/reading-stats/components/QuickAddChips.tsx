import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, v2ToneColors } from '@/shared/ui';

/** The quick adds: +٥, +١٠ and +جزء (a juz is 20 pages, ADR 0118). */
export const QUICK_ADD_PAGES = [5, 10, 20] as const;

const LTR_ISOLATE = '\u2066';
const POP_ISOLATE = '\u2069';

/**
 * The quick-add pills under the stepper (screens/frames/redesign-v2/ReadingLogSheetV2 «إضافة سريعة»): gold accent pills
 * in the gold tone's tile and ink. Each pill adds its pages to the day's total through `onAdd`. The pill text is wrapped in
 * left-to-right isolate marks (U+2066…U+2069), so the plus sign stays on the left in Arabic on Android too, where
 * `writingDirection` is ignored.
 */
export function QuickAddChips({ onAdd, testID = 'quick-add-chips' }: { onAdd: (pages: number) => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { tile, ink } = v2ToneColors(theme.colors, 'gold');

  return (
    <View accessibilityLabel={t('readingLog.quick.label')} style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }} testID={testID}>
      {QUICK_ADD_PAGES.map((pages) => {
        const isJuz = pages === 20;
        const label = isJuz ? t('readingLog.quick.juz') : t('readingLog.quick.plus', { n: formatNumber(pages, locale) });
        const accessibilityLabel = isJuz
          ? t('readingLog.quick.juzLabel', { n: formatNumber(pages, locale) })
          : t('readingLog.quick.add', { count: pages, n: formatNumber(pages, locale) });
        return (
          <Pressable
            accessibilityLabel={accessibilityLabel}
            accessibilityRole="button"
            key={pages}
            onPress={() => onAdd(pages)}
            style={({ pressed }) => ({
              alignItems: 'center',
              backgroundColor: tile,
              borderRadius: theme.radius.pill,
              justifyContent: 'center',
              minHeight: theme.size.touchTarget,
              opacity: pressed ? theme.opacity.pressed : 1,
              paddingHorizontal: 18,
            })}
            testID={`${testID}-${pages}`}
          >
            <UiText style={{ color: ink }} variant="subhead" weight={600}>
              {`${LTR_ISOLATE}${label}${POP_ISOLATE}`}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );
}
