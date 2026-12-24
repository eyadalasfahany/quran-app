import { useLocale, formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

/** The big count before the first question («استعدوا» then ٣ ٢ ١), in Amiri, in Arabic numerals in Arabic. */
export function CountdownNumber({ value, testID = 'countdown-number' }: { value: number; testID?: string }) {
  const { colors } = useTheme();
  const locale = useLocale();
  return (
    <UiText
      accessibilityLiveRegion="polite"
      accessibilityRole="text"
      align="center"
      style={{ color: colors.ink, fontSize: 132, lineHeight: 176 }}
      testID={testID}
      variant="displayMd"
    >
      {formatNumber(value, locale)}
    </UiText>
  );
}
