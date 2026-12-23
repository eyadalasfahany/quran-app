import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { HadithText } from '@/features/hadith/components/HadithText';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * The approved hadith of a badge, as the frame's gold card: the eyebrow, the text in the hadith feature's own text style,
 * and the reference (the book and the number) with a chevron. The text is the app's own collection, byte for byte; with
 * the collection not installed there is no text and no link, only the reference.
 */
export function BadgeHadithCard({
  label,
  text,
  reference,
  openLabel,
  onOpen,
  testID,
}: {
  /** «من السنة» */
  label: string;
  /** The hadith as stored, or null when the collection is not installed. */
  text: string | null;
  /** The book and the number, for example «صحيح البخاري · ٦٤٦٤». */
  reference: string;
  openLabel: string;
  onOpen: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const linked = text !== null;
  const row = (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
      <UiText tone={linked ? 'brand' : 'muted'} variant="caption" weight={600}>
        {reference}
      </UiText>
      {linked ? <Icon color={colors.brand} mirrorInRtl name={CHEVRON} size={16} /> : null}
    </View>
  );

  return (
    <V2Card style={{ gap: 6, padding: 14, paddingHorizontal: 16 }} testID={testID} variant="gold">
      <UiText tone="goldInk" variant="label" weight={500}>
        {label}
      </UiText>
      {text === null ? null : <HadithText testID={`${testID ?? 'badge-hadith'}-text`} text={text} variant="reader" />}
      {linked ? (
        <Pressable accessibilityHint={openLabel} accessibilityLabel={reference} accessibilityRole="link" onPress={onOpen} style={{ justifyContent: 'center', minHeight: 44 }}>
          {row}
        </Pressable>
      ) : (
        row
      )}
    </V2Card>
  );
}
