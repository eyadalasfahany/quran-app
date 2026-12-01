import { UiText } from '@/shared/ui';

/** The source's own instruction for a dua, a muted line above it, with no label (ADR 0105, decision 3). */
export function DuaInstructionLine({ text, testID = 'dua-instruction-line' }: { text: string; testID?: string }) {
  if (text.trim().length === 0) {
    return null;
  }

  return (
    <UiText align="center" style={{ writingDirection: 'rtl' }} testID={testID} tone="muted" variant="caption">
      {text}
    </UiText>
  );
}
