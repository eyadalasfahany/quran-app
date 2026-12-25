import { addDatabaseChangeListener } from 'expo-sqlite';

/** How long a table has to stay quiet before its readers read again. Shorter than a person can notice after a tap. */
export const CHANGE_SETTLE_MS = 30;

/**
 * Calls `onChange` once after a burst of writes to a table. SQLite reports every row on its own, so finishing a list of 24
 * Azkar sends 25 events: re-reading and re-rendering a screen on each of them kept Home busy for seconds. Returns the stop
 * function.
 */
export function watchTable(tableName: string, onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listener = addDatabaseChangeListener((event) => {
    if (event.tableName === tableName) {
      clearTimeout(timer);
      timer = setTimeout(onChange, CHANGE_SETTLE_MS);
    }
  });
  return () => {
    clearTimeout(timer);
    listener.remove();
  };
}
