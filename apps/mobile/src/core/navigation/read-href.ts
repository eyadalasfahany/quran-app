import type { Href } from 'expo-router';

/** The reader route for one verse, e.g. `/read/2:255`. Shared by the library index, search and the fiqh links (ADR 0113). */
export function readHref(verseKey: string): Href {
  return `/read/${verseKey}` as Href;
}
