/**
 * Splits a fiqh item body into display blocks (ADR 0111, frames PrayerGuideFiqhTopic and PrayerGuideFiqhTopicCases).
 * Layout only: every character of the body stays in some block except the «١. » list markers, which become the badge.
 * - A run of lines starting «١.» / «1.» is a numbered list.
 * - A line starting «مثال:» / «Example:» is an example; `label` is that word with its colon.
 * - Any other line is a paragraph.
 */
export type FiqhBodyBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: { number: string; text: string }[] }
  | { kind: 'example'; label: string; text: string };

const LIST_LINE = /^([0-9٠-٩]+)\.\s*(.*)$/u;
const EXAMPLE_LINE = /^(مثال:|Example:)\s*(.*)$/u;

export function parseFiqhBody(body: string): FiqhBodyBlock[] {
  const blocks: FiqhBodyBlock[] = [];

  for (const line of body.split('\n')) {
    if (line.trim() === '') {
      continue;
    }
    const list = LIST_LINE.exec(line);
    if (list !== null) {
      const last = blocks.at(-1);
      const [, number = '', text = ''] = list;
      const entry = { number, text };
      if (last?.kind === 'list') {
        last.items.push(entry);
      } else {
        blocks.push({ kind: 'list', items: [entry] });
      }
      continue;
    }
    const example = EXAMPLE_LINE.exec(line);
    if (example !== null) {
      const [, label = '', text = ''] = example;
      blocks.push({ kind: 'example', label, text });
      continue;
    }
    blocks.push({ kind: 'paragraph', text: line });
  }

  return blocks;
}
