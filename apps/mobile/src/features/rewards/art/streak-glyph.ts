/**
 * The drawn glyphs of the streak chip and the celebration (screens/frames/rewards, HomeStreakChip and BadgeEarnedSheet):
 * an eight-pointed star over a round centre. Built from theme colours at the call site, so no colour is written here.
 */
export function streakStarXml(fill: string, centre: string, size: number): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="50,4 63,37 96,50 63,63 50,96 37,63 4,50 37,37" fill="${fill}"/><circle cx="50" cy="50" r="14" fill="${centre}"/></svg>`;
}

/** The sparkle of the celebration: a four-pointed star (screens/, .rw-sparks b clip-path). */
export function sparkXml(fill: string): string {
  return `<svg width="100" height="100" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="50,0 61,39 100,50 61,61 50,100 39,61 0,50 39,39" fill="${fill}"/></svg>`;
}
