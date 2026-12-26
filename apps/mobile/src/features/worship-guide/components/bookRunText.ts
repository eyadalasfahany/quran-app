/** A text run without its outer spaces, as the booklet's words are drawn. Only spaces go: nothing inside the text changes. */
export function trimRunSpaces(run: string): string {
  return run.replace(/^ +| +$/g, '');
}
