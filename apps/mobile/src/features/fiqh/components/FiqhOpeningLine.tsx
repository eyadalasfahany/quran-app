// The opening line of an answer, in the assistant's voice (ADR 0127). Filled by code only, from the answer's data:
// which sources were searched and which had a text. The model never writes it.
import { useTranslation } from 'react-i18next';

import { arabicTextDirection, UiText } from '@/shared/ui';

import type { FiqhSection } from '../api/fiqh-api';

import { joinNames } from './join-names';

/** Which wording the line reads, from the answer's data. */
function openingKey(
  sections: FiqhSection[],
  mode: 'fast' | 'detailed',
): 'allFound' | 'someFound' | 'noneFound' | 'fastFound' | 'fastNone' | null {
  if (sections.length === 0) {
    return null;
  }
  if (mode === 'fast') {
    return sections.some((section) => section.quotes.length > 0) ? 'fastFound' : 'fastNone';
  }
  const foundCount = sections.filter((section) => section.status === 'answered').length;
  if (foundCount === sections.length) {
    return 'allFound';
  }
  return foundCount > 0 ? 'someFound' : 'noneFound';
}

export function FiqhOpeningLine({
  sections,
  mode,
  testID = 'fiqh-opening-line',
}: {
  sections: FiqhSection[];
  mode: 'fast' | 'detailed';
  testID?: string;
}) {
  const { t } = useTranslation();

  const key = openingKey(sections, mode);
  if (key === null) {
    return null;
  }

  const name = (branch: FiqhSection['branch']) => t(`fiqh.books.${branch}`);
  const searched = joinNames(
    sections.map((section) => name(section.branch)),
    t,
  );
  const found = joinNames(
    sections.filter((section) => section.status === 'answered').map((section) => name(section.branch)),
    t,
  );
  const missing = joinNames(
    sections.filter((section) => section.status !== 'answered').map((section) => name(section.branch)),
    t,
  );

  // Each key is written out, so the translation keys stay checked against the resources.
  const values = { searched, found, missing };
  let text: string;
  switch (key) {
    case 'allFound':
      text = t('fiqh.opening.allFound', values);
      break;
    case 'someFound':
      text = t('fiqh.opening.someFound', values);
      break;
    case 'noneFound':
      text = t('fiqh.opening.noneFound', values);
      break;
    case 'fastFound':
      text = t('fiqh.opening.fastFound');
      break;
    case 'fastNone':
      text = t('fiqh.opening.fastNone');
      break;
  }

  return (
    <UiText
      accessibilityRole="text"
      style={[arabicTextDirection, { fontSize: 16, lineHeight: 26 }]}
      testID={testID}
      variant="body"
    >
      {text}
    </UiText>
  );
}
