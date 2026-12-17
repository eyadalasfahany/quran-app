import type { ThemeName } from '@quran/design-tokens';

// Bead colours per theme (frames SibhaV2 and SibhaV2Dark, from Figma «Tasbih · Light» and «Tasbih · Dark»). Components
// read them from here, never raw hex. Each gradient runs highlight → body → shade.
export type BeadMaterials = {
  /** Beads not counted yet: ivory pearls in light, green stones in dark. */
  stone: readonly [string, string, string];
  /** Counted beads. */
  gold: readonly [string, string, string];
  /** The newest counted bead: emerald in light, jade in dark. */
  current: readonly [string, string, string];
  /** The newest bead's halo; transparent where Figma draws none (light). */
  glow: string;
  /** The soft shadow under every bead. */
  shadow: string;
  imam: readonly [string, string, string];
  tassel: readonly [string, string];
  /** The thread the beads hang on. */
  string: string;
};

const LIGHT_BEADS: BeadMaterials = {
  stone: ['#FFFDF6', '#F1E6CC', '#CDBB94'],
  gold: ['#F6D98A', '#D3A23E', '#946A1E'],
  current: ['#5E9C86', '#1F5A48', '#0D2E25'],
  glow: 'rgba(0, 0, 0, 0)',
  shadow: 'rgba(126, 95, 30, 0.28)',
  imam: ['#A77829', '#F6DC9A', '#A77829'],
  tassel: ['#1F4D40', '#2E6A57'],
  string: '#D3A23E',
};

const DARK_BEADS: BeadMaterials = {
  stone: ['#4C7B6B', '#1E4337', '#0B211B'],
  gold: ['#FCEBB8', '#E2B65E', '#A77829'],
  current: ['#D2F7E8', '#72C9A9', '#2E856A'],
  glow: 'rgba(242, 213, 142, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.35)',
  imam: ['#A77829', '#F6DC9A', '#A77829'],
  tassel: ['#C99A45', '#E2B65E'],
  string: '#E2B65E',
};

/** Light and sepia share Figma's light beads; dark has its own. */
export function beadMaterials(themeName: ThemeName): BeadMaterials {
  return themeName === 'dark' ? DARK_BEADS : LIGHT_BEADS;
}

/** One bead's radial gradient, lit from the top start corner like the frames. */
export function beadGradient([highlight, body, shade]: readonly [string, string, string]): string {
  return `radial-gradient(circle at 35% 30%, ${highlight} 0%, ${body} 50%, ${shade} 100%)`;
}
