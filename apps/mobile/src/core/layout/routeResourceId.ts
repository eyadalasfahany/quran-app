/**
 * Safely parse a route parameter as a resource ID.
 * Returns the integer if it is a positive integer, otherwise 0.
 * Handles both string and string[] (from optional/catch-all segments).
 */
export function routeResourceId(value: string | string[] | undefined): number {
  const text = Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
  const id = Number(text);
  return Number.isInteger(id) && id > 0 ? id : 0;
}
