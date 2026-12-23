import type { ImageSourcePropType } from 'react-native';

import type { Destination } from './destinations';

// The iOS native bar's own icons (ADR 0141). An SF Symbol's size cannot be set in the native bar, so each tab draws
// its 24 pt image instead: the outline for the default state, the filled one when selected. Made from Material Symbols
// (assets/images/tabs, scripts/generate-tab-icons.mjs). The Salah route has no tab item, so it has no icon.
export const NATIVE_TAB_ICONS: Record<
  Exclude<Destination['name'], '(salah)'>,
  { default: ImageSourcePropType; selected: ImageSourcePropType }
> = {
  '(home)': {
    default: require('../../../assets/images/tabs/home.png'),
    selected: require('../../../assets/images/tabs/home-filled.png'),
  },
  '(mushaf)': {
    default: require('../../../assets/images/tabs/mushaf.png'),
    selected: require('../../../assets/images/tabs/mushaf-filled.png'),
  },
  '(my-quran)': {
    default: require('../../../assets/images/tabs/my-quran.png'),
    selected: require('../../../assets/images/tabs/my-quran-filled.png'),
  },
  '(listen)': {
    default: require('../../../assets/images/tabs/listen.png'),
    selected: require('../../../assets/images/tabs/listen-filled.png'),
  },
  '(menu)': {
    default: require('../../../assets/images/tabs/menu.png'),
    selected: require('../../../assets/images/tabs/menu-filled.png'),
  },
};

/**
 * The AI circle's image on the native bar (ADR 0141). The bar draws no label on that circle, so the label is part of the
 * image, one per language and light or dark. It is 40 × 36 pt, so its corners stay inside the circle, and it never scales.
 */
export const NATIVE_ASK_AI_ICONS: Record<'ar' | 'en', Record<'light' | 'dark', ImageSourcePropType>> = {
  ar: {
    light: require('../../../assets/images/tabs/ask-ai-ar-light.png'),
    dark: require('../../../assets/images/tabs/ask-ai-ar-dark.png'),
  },
  en: {
    light: require('../../../assets/images/tabs/ask-ai-en-light.png'),
    dark: require('../../../assets/images/tabs/ask-ai-en-dark.png'),
  },
};
