import { typeScale } from '@quran/design-tokens';

import { UiText } from '@/shared/ui';

/**
 * The English meaning of a sourced dua (screens/, #DuaSourcedDetailEnglish): centred, LTR, never truncated.
 * The frame draws 20/30; the design tokens have no such size, so the `body` token (17/26) is scaled by `fontScale`.
 */
export function DuaSourcedEnglish({
  text,
  fontScale = 1,
  testID = 'dua-sourced-english',
}: {
  text: string;
  fontScale?: number;
  testID?: string;
}) {
  const { lineHeight, size } = typeScale.body;

  return (
    <UiText
      align="center"
      style={{ fontSize: size * fontScale, lineHeight: lineHeight * fontScale, writingDirection: 'ltr' }}
      testID={testID}
      variant="body"
    >
      {text}
    </UiText>
  );
}
