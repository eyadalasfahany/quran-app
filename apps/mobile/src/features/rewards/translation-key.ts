import type { ParseKeys } from 'i18next';

import ar from '@/core/i18n/locales/ar.json';

/** Every key of the interface copy, as the typed `t` expects it. */
export type TranslationKey = ParseKeys;

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function collectKeys(node: unknown, prefix: string, into: Set<string>): void {
  if (typeof node !== 'object' || node === null) {
    return;
  }
  for (const [name, value] of Object.entries(node)) {
    const path = prefix === '' ? name : `${prefix}.${name}`;
    if (typeof value === 'string') {
      into.add(path);
      // A count key is stored as `title_one`, `title_other`…; the base key `title` is what callers pass.
      const base = path.replace(PLURAL_SUFFIX, '');
      if (base !== path) {
        into.add(base);
      }
    } else {
      collectKeys(value, path, into);
    }
  }
}

const KNOWN = new Set<string>();
collectKeys(ar, '', KNOWN);

/**
 * Narrows a key read from data (a badge's catalog key) to a key the typed `t` accepts. It checks the key against the
 * interface copy at run time, so a key that was never written is caught by the test, not by a cast.
 */
export function isTranslationKey(key: string): key is TranslationKey {
  return KNOWN.has(key);
}
