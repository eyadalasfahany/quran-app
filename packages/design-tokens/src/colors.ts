// Values from quran-app-design-system.html until the Figma variables can be read (ADR 0005).
// Aliases are resolved: focusRing = brand, glassFallback = surfaceRaised.

export const themeNames = ['light', 'sepia', 'dark'] as const;

export type ThemeName = (typeof themeNames)[number];

export type ColorTokens = {
  surface: string;
  surfacePage: string;
  surfaceRaised: string;
  line: string;
  ink: string;
  inkMuted: string;
  brand: string;
  onBrand: string;
  brandSurface: string;
  onBrandSurface: string;
  gold: string;
  goldInk: string;
  highlightActive: string;
  highlightGold: string;
  highlightGreen: string;
  highlightBlue: string;
  highlightRose: string;
  danger: string;
  fillSecondary: string;
  /** Segmented-control and stepper track (screens/, Reader settings). */
  fillTrack: string;
  /** Selected segment in a segmented control; lighter than the track in dark. */
  segmentSelected: string;
  lineStrong: string;
  onBrandSurfaceMuted: string;
  goldOnBrandSurface: string;
  chartBlue: string;
  chartGray: string;
  playerLine: string;
  focusRing: string;
  glassFill: string;
  glassStroke: string;
  glassSelected: string;
  glassFallback: string;
  scrim: string;
  /** Salah hero green veils (screens/, #Salah); same in every theme. */
  salahHeroVeil: string;
  salahHeroVeilLower: string;
  /** Prayer-time row photo scrims over surfaceRaised (screens/, #Salah). */
  salahRowScrimBase: string;
  salahRowScrimTop: string;
  salahRowScrimLastBase: string;
  salahRowScrimLastTop: string;
  salahRowScrimActiveBase: string;
  salahRowScrimActiveTop: string;
  salahRowScrimActiveTint: string;
  salahRowScrimPastBase: string;
  salahRowScrimPastTop: string;
  playerBg: string;
  playerInk: string;
  playerMuted: string;
  playerAccent: string;
  /** The options bar's glass on player-bg (screens/, #Player). */
  playerGlassFill: string;
  playerGlassStroke: string;
  /** The Qibla instrument (screens/, #Qibla). Same in every theme, like player*. */
  qiblaGlowBrand: string;
  qiblaTickMinor: string;
  qiblaTickMajor: string;
  qiblaGoldSoft: string;
  qiblaGoldStroke: string;
  qiblaGoldHalo: string;
  qiblaAlignedHalo: string;
  qiblaBezelFrom: string;
  qiblaBezelTo: string;
  qiblaHubFrom: string;
  qiblaHubTo: string;
  qiblaHubRing: string;
  qiblaDartFrom: string;
  qiblaDartGlow: string;
  qiblaCounterweight: string;
  /** Hadith collection covers (screens/frames/hadith, HadithCollCovers*). Same in every theme. */
  coverGreen: string;
  coverMaroon: string;
  coverNavy: string;
  coverBrown: string;
  coverNeutral: string;
  coverTitle: string;
  coverOrnament: string;
  coverFrameLine: string;
  coverSpine: string;
  coverSpineEdge: string;
  coverPageEdge: string;
  coverShadow: string;
  coverShadowSoft: string;
  /** Menu section icon tiles and their ink (screens/frames/menu, MenuSections*). */
  tileGreen: string;
  tileGreenInk: string;
  tileGold: string;
  tileGoldInk: string;
  tileBlue: string;
  tileBlueInk: string;
  tileRose: string;
  tileRoseInk: string;
  tileNeutral: string;
  tileNeutralInk: string;
  /** Redesign v2 (ADR 0116). */
  cardStroke: string;
  cardGradientEnd: string;
  /** The Menu's calendar card (frame MenuV3): its 149° wash, stroke, divider and the moon's glow. */
  calendarCardStart: string;
  calendarCardEnd: string;
  calendarCardStroke: string;
  calendarCardDivider: string;
  calendarMoonGlow: string;
  goldBright: string;
  iconTileStart: string;
  iconTileEnd: string;
  iconTileInk: string;
  heroDayTop: string;
  heroDayMid: string;
  heroDayBottom: string;
  heroNightTop: string;
  heroNightMid: string;
  heroNightBottom: string;
  heroInk: string;
  heroAccent: string;
  playGoldStart: string;
  playGoldEnd: string;
  /** Redesign v2 chip fill: highlightGold at 80% (ADR 0116). */
  chip: string;
};

export type ShadowTokens = {
  glass: string;
  raised: string;
  /** Redesign v2 card (ADR 0116): the v2 --shadow-sm. */
  card: string;
};

export const colors: Record<ThemeName, ColorTokens> = {
  light: {
    surface: '#f7f3ea',
    surfacePage: '#f7f3ea',
    surfaceRaised: '#fffdf8',
    line: '#eddfb9',
    ink: '#13231f',
    inkMuted: '#5b6a64',
    brand: '#1f4d40',
    onBrand: '#f7f3ea',
    brandSurface: '#1f4d40',
    onBrandSurface: '#f7f3ea',
    gold: '#a07c33',
    goldInk: '#7e5f1e',
    highlightActive: '#ecece5',
    highlightGold: '#f3e3b5',
    highlightGreen: '#c4dfcc',
    highlightBlue: '#b7cde6',
    highlightRose: '#e8b9b9',
    danger: '#a3392b',
    fillSecondary: '#efe8d8',
    fillTrack: 'rgba(19, 35, 31, 0.06)',
    segmentSelected: '#fffdf8',
    lineStrong: '#d9d0bc',
    onBrandSurfaceMuted: '#d9e2dd',
    goldOnBrandSurface: '#c9a961',
    chartBlue: '#4f86a8',
    chartGray: '#78877f',
    playerLine: '#24352f',
    focusRing: '#1f4d40',
    glassFill: 'rgba(255, 253, 248, 0.72)',
    glassStroke: 'rgba(255, 255, 255, 0.75)',
    glassSelected: 'rgba(31, 77, 64, 0.10)',
    glassFallback: '#fffdf8',
    scrim: 'rgba(19, 35, 31, 0.40)',
    salahHeroVeil: 'rgba(31, 77, 64, 0.56)',
    salahHeroVeilLower: 'rgba(19, 44, 37, 0.55)',
    salahRowScrimBase: 'rgba(255, 253, 248, 0.561)',
    salahRowScrimTop: 'rgba(255, 253, 248, 0.412)',
    salahRowScrimLastBase: 'rgba(255, 253, 248, 0.541)',
    salahRowScrimLastTop: 'rgba(255, 253, 248, 0.392)',
    salahRowScrimActiveBase: 'rgba(255, 253, 248, 0.459)',
    salahRowScrimActiveTop: 'rgba(255, 253, 248, 0.302)',
    salahRowScrimActiveTint: 'rgba(31, 77, 64, 0.051)',
    salahRowScrimPastBase: 'rgba(255, 253, 248, 0.78)',
    salahRowScrimPastTop: 'rgba(255, 253, 248, 0.62)',
    playerBg: '#0e1b18',
    playerInk: '#f3eee2',
    playerMuted: '#a7b3ad',
    playerAccent: '#e6c77e',
    playerGlassFill: 'rgba(255, 255, 255, 0.07)',
    playerGlassStroke: 'rgba(255, 255, 255, 0.14)',
    qiblaGlowBrand: 'rgba(31, 77, 64, 0.5)',
    qiblaTickMinor: 'rgba(243, 238, 226, 0.16)',
    qiblaTickMajor: 'rgba(243, 238, 226, 0.45)',
    qiblaGoldSoft: 'rgba(201, 169, 97, 0.12)',
    qiblaGoldStroke: 'rgba(201, 169, 97, 0.4)',
    qiblaGoldHalo: 'rgba(201, 169, 97, 0.35)',
    qiblaAlignedHalo: 'rgba(201, 169, 97, 0.13)',
    qiblaBezelFrom: '#13201c',
    qiblaBezelTo: '#0b1411',
    qiblaHubFrom: '#182b26',
    qiblaHubTo: '#0a1310',
    qiblaHubRing: 'rgba(243, 238, 226, 0.25)',
    qiblaDartFrom: '#a07c33',
    qiblaDartGlow: 'rgba(230, 199, 126, 0.55)',
    qiblaCounterweight: 'rgba(243, 238, 226, 0.22)',
    coverGreen: '#1f4d40',
    coverMaroon: '#6b2a34',
    coverNavy: '#243b5e',
    coverBrown: '#5c4130',
    coverNeutral: '#4a5a55',
    coverTitle: '#f7f3ea',
    coverOrnament: '#c9a961',
    coverFrameLine: 'rgba(201, 169, 97, 0.7)',
    coverSpine: 'rgba(0, 0, 0, 0.28)',
    coverSpineEdge: 'rgba(201, 169, 97, 0.45)',
    coverPageEdge: '#efe6d2',
    coverShadow: 'rgba(19, 35, 31, 0.28)',
    coverShadowSoft: 'rgba(19, 35, 31, 0.14)',
    tileGreen: '#dcebe2',
    tileGreenInk: '#1f4d40',
    tileGold: '#f5e7c4',
    tileGoldInk: '#7e5f1e',
    tileBlue: '#dbe6f2',
    tileBlueInk: '#243b5e',
    tileRose: '#f3dcdc',
    tileRoseInk: '#7a2f3a',
    tileNeutral: '#efe8d8',
    tileNeutralInk: '#44524d',
    cardStroke: '#eddfb9',
    cardGradientEnd: '#f5ead0',
    calendarCardStart: '#fbeef0',
    calendarCardEnd: '#fffdf8',
    calendarCardStroke: '#efd3d9',
    calendarCardDivider: '#efd3d9',
    calendarMoonGlow: 'rgba(232, 160, 174, 0.35)',
    goldBright: '#d9b565',
    iconTileStart: '#2e6e5b',
    iconTileEnd: '#163a30',
    iconTileInk: '#fffdf8',
    heroDayTop: '#163a30',
    heroDayMid: '#4a7d5f',
    heroDayBottom: '#1f4a3e',
    heroNightTop: '#0d1b22',
    heroNightMid: '#1d4a4a',
    heroNightBottom: '#16332f',
    heroInk: '#fffdf8',
    heroAccent: '#f2d58e',
    playGoldStart: '#f2d58e',
    playGoldEnd: '#c9a961',
    chip: 'rgba(243, 227, 181, 0.8)',
  },
  sepia: {
    surface: '#f1e6cf',
    surfacePage: '#f1e6cf',
    surfaceRaised: '#f8efdc',
    line: '#e3cf9f',
    ink: '#2b2116',
    inkMuted: '#6b5a44',
    brand: '#1f4d40',
    onBrand: '#f7f3ea',
    brandSurface: '#1f4d40',
    onBrandSurface: '#f7f3ea',
    gold: '#8c6a2b',
    goldInk: '#6e521c',
    highlightActive: '#e5dfcb',
    highlightGold: '#ead39b',
    highlightGreen: '#c3d6b4',
    highlightBlue: '#b4c9d1',
    highlightRose: '#e2b6a6',
    danger: '#963425',
    fillSecondary: '#e8dcc2',
    fillTrack: 'rgba(43, 33, 22, 0.06)',
    segmentSelected: '#f8efdc',
    lineStrong: '#cfbf9f',
    onBrandSurfaceMuted: '#d9e2dd',
    goldOnBrandSurface: '#c9a961',
    chartBlue: '#4f86a8',
    chartGray: '#78877f',
    playerLine: '#24352f',
    focusRing: '#1f4d40',
    glassFill: 'rgba(248, 239, 220, 0.72)',
    glassStroke: 'rgba(255, 250, 238, 0.75)',
    glassSelected: 'rgba(31, 77, 64, 0.10)',
    glassFallback: '#f8efdc',
    scrim: 'rgba(43, 33, 22, 0.40)',
    salahHeroVeil: 'rgba(31, 77, 64, 0.56)',
    salahHeroVeilLower: 'rgba(19, 44, 37, 0.55)',
    salahRowScrimBase: 'rgba(248, 239, 220, 0.561)',
    salahRowScrimTop: 'rgba(248, 239, 220, 0.412)',
    salahRowScrimLastBase: 'rgba(248, 239, 220, 0.541)',
    salahRowScrimLastTop: 'rgba(248, 239, 220, 0.392)',
    salahRowScrimActiveBase: 'rgba(248, 239, 220, 0.459)',
    salahRowScrimActiveTop: 'rgba(248, 239, 220, 0.302)',
    salahRowScrimActiveTint: 'rgba(31, 77, 64, 0.051)',
    salahRowScrimPastBase: 'rgba(248, 239, 220, 0.78)',
    salahRowScrimPastTop: 'rgba(248, 239, 220, 0.62)',
    playerBg: '#0e1b18',
    playerInk: '#f3eee2',
    playerMuted: '#a7b3ad',
    playerAccent: '#e6c77e',
    playerGlassFill: 'rgba(255, 255, 255, 0.07)',
    playerGlassStroke: 'rgba(255, 255, 255, 0.14)',
    qiblaGlowBrand: 'rgba(31, 77, 64, 0.5)',
    qiblaTickMinor: 'rgba(243, 238, 226, 0.16)',
    qiblaTickMajor: 'rgba(243, 238, 226, 0.45)',
    qiblaGoldSoft: 'rgba(201, 169, 97, 0.12)',
    qiblaGoldStroke: 'rgba(201, 169, 97, 0.4)',
    qiblaGoldHalo: 'rgba(201, 169, 97, 0.35)',
    qiblaAlignedHalo: 'rgba(201, 169, 97, 0.13)',
    qiblaBezelFrom: '#13201c',
    qiblaBezelTo: '#0b1411',
    qiblaHubFrom: '#182b26',
    qiblaHubTo: '#0a1310',
    qiblaHubRing: 'rgba(243, 238, 226, 0.25)',
    qiblaDartFrom: '#a07c33',
    qiblaDartGlow: 'rgba(230, 199, 126, 0.55)',
    qiblaCounterweight: 'rgba(243, 238, 226, 0.22)',
    coverGreen: '#1f4d40',
    coverMaroon: '#6b2a34',
    coverNavy: '#243b5e',
    coverBrown: '#5c4130',
    coverNeutral: '#4a5a55',
    coverTitle: '#f7f3ea',
    coverOrnament: '#c9a961',
    coverFrameLine: 'rgba(201, 169, 97, 0.7)',
    coverSpine: 'rgba(0, 0, 0, 0.28)',
    coverSpineEdge: 'rgba(201, 169, 97, 0.45)',
    coverPageEdge: '#efe6d2',
    coverShadow: 'rgba(19, 35, 31, 0.28)',
    coverShadowSoft: 'rgba(19, 35, 31, 0.14)',
    tileGreen: '#d9e3c8',
    tileGreenInk: '#2f5236',
    tileGold: '#ecd9a8',
    tileGoldInk: '#6e521c',
    tileBlue: '#d3dfe1',
    tileBlueInk: '#2a4655',
    tileRose: '#efd5c8',
    tileRoseInk: '#6b2f26',
    tileNeutral: '#e9dcc0',
    tileNeutralInk: '#54452f',
    cardStroke: '#e3cf9f',
    cardGradientEnd: '#f1e2c0',
    // No sepia frame: sepia takes MenuV3Light's values.
    calendarCardStart: '#fbeef0',
    calendarCardEnd: '#fffdf8',
    calendarCardStroke: '#efd3d9',
    calendarCardDivider: '#efd3d9',
    calendarMoonGlow: 'rgba(232, 160, 174, 0.35)',
    goldBright: '#d4ae5c',
    iconTileStart: '#2e6e5b',
    iconTileEnd: '#163a30',
    iconTileInk: '#fffdf8',
    heroDayTop: '#163a30',
    heroDayMid: '#4a7d5f',
    heroDayBottom: '#1f4a3e',
    heroNightTop: '#0d1b22',
    heroNightMid: '#1d4a4a',
    heroNightBottom: '#16332f',
    heroInk: '#fffdf8',
    heroAccent: '#f2d58e',
    playGoldStart: '#f2d58e',
    playGoldEnd: '#c9a961',
    chip: 'rgba(234, 211, 155, 0.8)',
  },
  dark: {
    surface: '#0e1715',
    surfacePage: '#0e1715',
    surfaceRaised: '#172421',
    line: '#2a3a34',
    ink: '#ece6d8',
    inkMuted: '#a7b3ad',
    brand: '#8cc5af',
    onBrand: '#0e1715',
    brandSurface: '#1f4d40',
    onBrandSurface: '#f7f3ea',
    gold: '#c9a961',
    goldInk: '#e6c77e',
    highlightActive: '#2b2f2d',
    highlightGold: '#3d3519',
    highlightGreen: '#1e3a2e',
    highlightBlue: '#1e2d3f',
    highlightRose: '#3f2427',
    danger: '#f0a493',
    fillSecondary: '#24342f',
    fillTrack: 'rgba(236, 230, 216, 0.06)',
    segmentSelected: '#24342f',
    lineStrong: '#3c4f48',
    onBrandSurfaceMuted: '#d9e2dd',
    goldOnBrandSurface: '#c9a961',
    chartBlue: '#7fb0cf',
    chartGray: '#8a9a93',
    playerLine: '#24352f',
    focusRing: '#8cc5af',
    glassFill: 'rgba(23, 36, 33, 0.62)',
    glassStroke: 'rgba(255, 255, 255, 0.14)',
    glassSelected: 'rgba(140, 197, 175, 0.16)',
    glassFallback: '#172421',
    scrim: 'rgba(0, 0, 0, 0.55)',
    salahHeroVeil: 'rgba(31, 77, 64, 0.56)',
    salahHeroVeilLower: 'rgba(19, 44, 37, 0.55)',
    salahRowScrimBase: 'rgba(23, 36, 33, 0.439)',
    salahRowScrimTop: 'rgba(23, 36, 33, 0.290)',
    salahRowScrimLastBase: 'rgba(23, 36, 33, 0.400)',
    salahRowScrimLastTop: 'rgba(23, 36, 33, 0.271)',
    salahRowScrimActiveBase: 'rgba(23, 36, 33, 0.361)',
    salahRowScrimActiveTop: 'rgba(23, 36, 33, 0.251)',
    salahRowScrimActiveTint: 'rgba(140, 197, 175, 0.071)',
    salahRowScrimPastBase: 'rgba(23, 36, 33, 0.82)',
    salahRowScrimPastTop: 'rgba(23, 36, 33, 0.65)',
    playerBg: '#0e1b18',
    playerInk: '#f3eee2',
    playerMuted: '#a7b3ad',
    playerAccent: '#e6c77e',
    playerGlassFill: 'rgba(255, 255, 255, 0.07)',
    playerGlassStroke: 'rgba(255, 255, 255, 0.14)',
    qiblaGlowBrand: 'rgba(31, 77, 64, 0.5)',
    qiblaTickMinor: 'rgba(243, 238, 226, 0.16)',
    qiblaTickMajor: 'rgba(243, 238, 226, 0.45)',
    qiblaGoldSoft: 'rgba(201, 169, 97, 0.12)',
    qiblaGoldStroke: 'rgba(201, 169, 97, 0.4)',
    qiblaGoldHalo: 'rgba(201, 169, 97, 0.35)',
    qiblaAlignedHalo: 'rgba(201, 169, 97, 0.13)',
    qiblaBezelFrom: '#13201c',
    qiblaBezelTo: '#0b1411',
    qiblaHubFrom: '#182b26',
    qiblaHubTo: '#0a1310',
    qiblaHubRing: 'rgba(243, 238, 226, 0.25)',
    qiblaDartFrom: '#a07c33',
    qiblaDartGlow: 'rgba(230, 199, 126, 0.55)',
    qiblaCounterweight: 'rgba(243, 238, 226, 0.22)',
    coverGreen: '#1f4d40',
    coverMaroon: '#6b2a34',
    coverNavy: '#243b5e',
    coverBrown: '#5c4130',
    coverNeutral: '#4a5a55',
    coverTitle: '#f7f3ea',
    coverOrnament: '#c9a961',
    coverFrameLine: 'rgba(201, 169, 97, 0.7)',
    coverSpine: 'rgba(0, 0, 0, 0.28)',
    coverSpineEdge: 'rgba(201, 169, 97, 0.45)',
    coverPageEdge: '#efe6d2',
    coverShadow: 'rgba(19, 35, 31, 0.28)',
    coverShadowSoft: 'rgba(19, 35, 31, 0.14)',
    tileGreen: '#1d4033',
    tileGreenInk: '#8fd1b0',
    tileGold: '#3f3318',
    tileGoldInk: '#e6c77e',
    tileBlue: '#1c3249',
    tileBlueInk: '#9cc3e6',
    tileRose: '#432629',
    tileRoseInk: '#eaa9b0',
    tileNeutral: '#24332f',
    tileNeutralInk: '#c3cdc8',
    cardStroke: '#2a3a34',
    cardGradientEnd: '#172421',
    calendarCardStart: '#2b1e28',
    calendarCardEnd: '#161a1f',
    calendarCardStroke: '#3a2a30',
    calendarCardDivider: 'rgba(255, 255, 255, 0.08)',
    calendarMoonGlow: 'rgba(232, 160, 174, 0.35)',
    goldBright: '#e6c77e',
    iconTileStart: '#2c6a57',
    iconTileEnd: '#132f28',
    iconTileInk: '#fffdf8',
    heroDayTop: '#163a30',
    heroDayMid: '#4a7d5f',
    heroDayBottom: '#1f4a3e',
    heroNightTop: '#0d1b22',
    heroNightMid: '#1d4a4a',
    heroNightBottom: '#16332f',
    heroInk: '#fffdf8',
    heroAccent: '#f2d58e',
    playGoldStart: '#f2d58e',
    playGoldEnd: '#c9a961',
    chip: 'rgba(230, 199, 126, 0.16)',
  },
};

// Increase Contrast overrides per theme (iOS isDarkerSystemColorsEnabled, Android isHighTextContrastEnabled).
// The theme stays the app's choice; these replace a few of its values.
export type HighContrastTokens = Pick<ColorTokens, 'line' | 'lineStrong' | 'inkMuted' | 'glassStroke' | 'cardStroke'>;

export const highContrast: Record<ThemeName, HighContrastTokens> = {
  light: { line: '#8a816d', lineStrong: '#787060', inkMuted: '#44524d', glassStroke: 'rgba(19, 35, 31, 0.30)', cardStroke: '#8a816d' },
  sepia: { line: '#85735a', lineStrong: '#756445', inkMuted: '#54452f', glassStroke: 'rgba(43, 33, 22, 0.30)', cardStroke: '#85735a' },
  dark: { line: '#71867e', lineStrong: '#8a9e96', inkMuted: '#c3cdc8', glassStroke: 'rgba(255, 255, 255, 0.40)', cardStroke: '#71867e' },
};

// CSS box-shadow strings; React Native's `boxShadow` style takes them as-is.
export const shadows: Record<ThemeName, ShadowTokens> = {
  light: {
    glass: '0 8px 32px rgba(19, 35, 31, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
    raised: '0 1px 2px rgba(19, 35, 31, 0.08)',
    card: '0 8px 20px -8px rgba(126, 95, 30, 0.07)',
  },
  sepia: {
    glass: '0 8px 32px rgba(43, 33, 22, 0.14), inset 0 1px 0 rgba(255, 250, 238, 0.6)',
    raised: '0 1px 2px rgba(43, 33, 22, 0.08)',
    card: '0 8px 20px -8px rgba(126, 95, 30, 0.07)',
  },
  dark: {
    glass: '0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
    raised: '0 1px 2px rgba(0, 0, 0, 0.4)',
    card: '0 8px 20px -8px rgba(0, 0, 0, 0.3)',
  },
};

// Cream launch backdrop shown behind the native splash and the animated overlay. Not a theme colour: it stays cream
// in every theme, and app.config.ts repeats the same value for expo-splash-screen.
export const launchBackground = '#F9F7F2';

// Gold pen of the animated splash's line-art mosque (ADR 0088): the logo's gold, the same in every theme.
export const launchGold = '#a07c33';

// Backgrounds of the shared ayah image (ADR 0120 item 5; frame AyahShareImagePalettes). Not theme colours: the image
// looks the same whatever theme the app is in. `background` is one colour, or two for the peach gradient (160°).
export const shareCardBackgroundKeys = ['white', 'black', 'green', 'navy', 'cream', 'peach'] as const;

export type ShareCardBackgroundKey = (typeof shareCardBackgroundKeys)[number];

export type ShareCardPalette = {
  /** One colour, or [from, to] for a gradient at `angle` degrees. */
  background: readonly [string] | readonly [string, string];
  angle: number;
  /** Gradient stop positions in percent, [from, to]. Absent means [0, 100]. */
  stops?: readonly [number, number];
  /** Optional 1 pt edge drawn inside the card (light backgrounds). */
  stroke: string | null;
  /** Ayah text. */
  ink: string;
  /** «﴿N﴾» marks and the divider. */
  accent: string;
  caption: string;
  /** «بواسطة تطبيق طيبة» pill fill. */
  chip: string;
  /** Pill border. */
  chipLine: string;
  /** Pill text. */
  chipInk: string;
  art: 'pattern' | 'ornament' | 'none';
};

export const shareCardPalettes: Record<ShareCardBackgroundKey, ShareCardPalette> = {
  white: {
    background: ['#fffdf8'],
    angle: 0,
    stroke: '#eddfb9',
    ink: '#13231f',
    accent: '#a07c33',
    caption: '#5b6a64',
    chip: 'rgba(243, 227, 181, 0.55)',
    chipLine: 'rgba(160, 124, 51, 0.35)',
    chipInk: '#7e5f1e',
    art: 'ornament',
  },
  black: {
    background: ['#1d1f1e', '#050606'],
    angle: 160,
    stops: [0, 75],
    stroke: null,
    ink: '#f7f3ea',
    accent: '#e6c77e',
    caption: '#b9b6ad',
    chip: 'rgba(255, 255, 255, 0.06)',
    chipLine: 'rgba(230, 199, 126, 0.35)',
    chipInk: '#e6c77e',
    art: 'pattern',
  },
  green: {
    background: ['#2c6a57', '#112c25'],
    angle: 138,
    stops: [0, 71],
    stroke: null,
    ink: '#fffdf8',
    accent: '#e6c77e',
    caption: '#d9e2dd',
    chip: '#295e4f',
    chipLine: 'rgba(255, 255, 255, 0.2)',
    chipInk: '#e6c77e',
    art: 'pattern',
  },
  navy: {
    background: ['#2a3d66', '#111a30'],
    angle: 150,
    stops: [0, 75],
    stroke: null,
    ink: '#f7f3ea',
    accent: '#e6c77e',
    caption: '#c9d1e0',
    chip: 'rgba(255, 255, 255, 0.07)',
    chipLine: 'rgba(255, 255, 255, 0.2)',
    chipInk: '#e6c77e',
    art: 'pattern',
  },
  cream: {
    background: ['#fffdf8', '#f5ead0'],
    angle: 180,
    stroke: '#f3e3b5',
    ink: '#1f4d40',
    accent: '#a07c33',
    caption: '#5b6a64',
    chip: 'rgba(230, 199, 126, 0.35)',
    chipLine: 'rgba(160, 124, 51, 0.3)',
    chipInk: '#7e5f1e',
    art: 'ornament',
  },
  peach: {
    background: ['#f4c3a4', '#e08f69'],
    angle: 160,
    stroke: null,
    ink: '#2e1a12',
    accent: '#7a4126',
    caption: '#5a3424',
    chip: 'rgba(255, 253, 248, 0.35)',
    chipLine: 'rgba(122, 65, 38, 0.3)',
    chipInk: '#5a3424',
    art: 'none',
  },
};

/** The background a new reader gets (the developer's reference: the app's green). */
export const defaultShareCardBackground: ShareCardBackgroundKey = 'green';

// Tajweed colours (ADR 0121): the colour of each tajweed rule in the Reading and Focus text. Indexed as the
// tajweed.db `colours` list; the names and their order are fixed by that data, so keep them in step with it.
export const tajweedColorNames = ['darkred', 'red', 'orange', 'gold', 'green', 'lightblue', 'darkblue', 'grey'] as const;

export type TajweedColorName = (typeof tajweedColorNames)[number];

const tajweedLight: Record<TajweedColorName, string> = {
  darkred: '#B50000',
  red: '#F40000',
  orange: '#FF7B00',
  gold: '#CE9E00',
  green: '#09B000',
  lightblue: '#2FADFF',
  darkblue: '#3F48E6',
  grey: '#A5A5A5',
};

export const tajweedColors: Record<ThemeName, Record<TajweedColorName, string>> = {
  light: tajweedLight,
  sepia: tajweedLight,
  dark: {
    darkred: '#E30000',
    red: '#FF5E8E',
    orange: '#FF8E3B',
    gold: '#E3B53B',
    green: '#26B55D',
    lightblue: '#00DEFF',
    darkblue: '#6F9BFF',
    grey: '#9D9999',
  },
};
