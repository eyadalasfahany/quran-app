import { formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText } from '@/shared/ui';

/** Focus frame: the ayah before and the ayah after, dimmed. */
export function FocusAside({
  textUthmani,
  verseNumber,
  fontScale = 1,
  face,
  testID,
}: {
  textUthmani: string;
  verseNumber: number;
  fontScale?: number;
  /** A riwayah's own text face (ADR 0100): the text then holds each ayah's mark. */
  face?: string;
  testID?: string;
}) {
  const theme = useTheme();
  // A riwayah's text carries its own ayah marks, as stored; Hafs text gets its number here.
  const line = face === undefined ? `${textUthmani} ﴿${formatNumber(verseNumber, 'ar')}﴾` : textUthmani;

  return (
    <QuranText
      accessibilityElementsHidden
      align="center"
      face={face}
      fontScale={fontScale}
      importantForAccessibility="no-hide-descendants"
      style={{ opacity: theme.opacity.focusAside }}
      testID={testID}
      variant="quranFocusAside"
    >
      {line}
    </QuranText>
  );
}
