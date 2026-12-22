/** The badge id from the route. It arrives decoded; a missing or non-string id opens the sheet with only close. */
export function badgeIdParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** The streak to open first: Azkar only when the card asked for it, reading for anything else. */
export function streakParam(value: string | string[] | undefined): 'reading' | 'azkar' {
  return value === 'azkar' ? 'azkar' : 'reading';
}
