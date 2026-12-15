import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** The quick adds: +٥, +١٠ and +جزء (a juz is 20 pages, ADR 0118). */
export const QUICK_ADD_PAGES = [5, 10, 20] as const;

/**
 * The quick-add chips under the stepper (screens/frames/home/ReadingLogSheet «إضافة سريعة»). Each chip adds its pages to
 * the day's total through `onAdd`. The chip text stays LTR, so the plus sign stays on the left in Arabic.
 */
export function QuickAddChips({ onAdd, testID = 'quick-add-chips' }: { onAdd: (pages: number) => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const colors = useContrastColors();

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
              backgroundColor: pressed ? theme.colors.glassSelected : theme.colors.surfaceRaised,
              borderColor: colors.line,
              borderRadius: 22,
              borderWidth: theme.stroke.hairline,
              justifyContent: 'center',
              minHeight: theme.size.touchTarget,
              paddingHorizontal: theme.space[4],
            })}
            testID={`${testID}-${pages}`}
          >
            <UiText style={{ writingDirection: 'ltr' }} variant="subhead" weight={600}>
              {label}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );
}
