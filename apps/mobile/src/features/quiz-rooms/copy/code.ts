/** The room code is six digits (plan §2, the contract's `code`). */
export const CODE_LENGTH = 6;

/**
 * Keeps the digits of what was typed or pasted, Western or Arabic-Indic, as Western digits, and at most six of them. Any
 * other character (a space, a dash, a letter) is dropped, so a pasted «٤٨٢ ٩١٦» becomes «482916».
 */
export function normalizeCode(text: string): string {
  const western = text.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  return western.replace(/\D/g, '').slice(0, CODE_LENGTH);
}
