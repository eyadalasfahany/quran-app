import { useTheme } from '@/core/theme';
import { QuranText } from '@/shared/ui/QuranText';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

/**
 * The dua on the winner's screen: Ta-Ha 114, the whole ayah, drawn through the Quran text component (frame QuizRoomWinner).
 * The ayah's text is passed in by the screen from the Tanzil text in the app's content, so this component never holds or
 * changes Quran text. `reference` is its place: «طه · ١١٤». The Quran text keeps its own font and is never cut.
 */
export function WinnerDuaCard({
  title,
  ayah,
  reference,
  testID = 'winner-dua-card',
}: {
  title: string;
  /** The ayah exactly as stored in the app's content (Tanzil), passed in: never typed in code. */
  ayah: string;
  reference: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <V2Card style={{ alignItems: 'center', gap: 10 }} testID={testID}>
      <UiText align="center" style={{ color: colors.goldInk }} variant="caption" weight={500}>
        {title}
      </UiText>
      <QuranText align="center" tone="ink" variant="quranReading">
        {`﴿${ayah}﴾`}
      </QuranText>
      <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
        {reference}
      </UiText>
    </V2Card>
  );
}
