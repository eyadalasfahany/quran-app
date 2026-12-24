import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

/**
 * One note under a dua's reading card, such as the meaning or the benefits (frames «DuaDetailV2» and «DuaHadithDetailV2»,
 * ADR 0149 part 4): a V2 card with the heading in Amiri 20 over goldInk and the text at 17 over 32, as the source gives it.
 */
export function DuaNoteCard({ title, body, testID = 'dua-note-card' }: { title: string; body: string; testID?: string }) {
  const theme = useTheme();

  return (
    <V2Card style={{ gap: theme.space[2], paddingHorizontal: theme.space[5], paddingVertical: theme.space[4] }} testID={testID}>
      <UiText
        accessibilityRole="header"
        style={{ color: theme.colors.goldInk, fontSize: 20, lineHeight: 30 }}
        testID={`${testID}-title`}
        variant="displaySm"
      >
        {title}
      </UiText>
      <UiText style={{ fontSize: 17, lineHeight: 32 }} testID={`${testID}-body`} variant="body">
        {body}
      </UiText>
    </V2Card>
  );
}
