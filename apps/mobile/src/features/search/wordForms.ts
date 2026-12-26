/** Arabic letters only (after normalisation: no marks, hamza and alef forms already mapped). */
const ARABIC_WORD = /^[\u0621-\u064a]{2,}$/u;
const DEFINITE_PREFIX = 'ال';

/**
 * The forms a search token may take in the text, for a token already normalised (ADR 0159 §3). The first form is the token
 * itself. A word with «ال» and four letters or more is also found after its attached letters (و، ف، ب، ك، ل), and a
 * shorter Arabic word also with «ال» and «ل» in front; a word of three letters or more is found with و، ف، ب، ل، ك in front.
 * One letter, digits and Latin are found as typed.
 *
 * Example: «عرفات» → عرفات, بعرفات (and the «ال» forms); «الطواف» → الطواف, والطواف, للطواف.
 */
export function wordForms(token: string): string[] {
  const forms = [token];
  if (!ARABIC_WORD.test(token)) {
    return forms;
  }

  if (token.startsWith(DEFINITE_PREFIX) && token.length >= 4) {
    const rest = token.slice(DEFINITE_PREFIX.length);
    forms.push(`و${token}`, `ف${token}`, `ب${token}`, `ك${token}`, `لل${rest}`, `وب${token}`, `ولل${rest}`);
    return unique(forms);
  }

  forms.push(`${DEFINITE_PREFIX}${token}`, `و${DEFINITE_PREFIX}${token}`, `ف${DEFINITE_PREFIX}${token}`, `ب${DEFINITE_PREFIX}${token}`, `ك${DEFINITE_PREFIX}${token}`, `لل${token}`);
  if (token.length >= 3) {
    forms.push(`و${token}`, `ف${token}`, `ب${token}`, `ل${token}`, `ك${token}`);
  }
  return unique(forms);
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}
