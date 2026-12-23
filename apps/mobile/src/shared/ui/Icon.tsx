import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import bold from 'expo-symbols/androidWeights/bold';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { I18nManager, Platform, useWindowDimensions, View, type ColorValue } from 'react-native';

/** Material Symbols 400 regular with the FILL axis on (outlined `pause` reads hollow on Android). */
const ANDROID_FILLED = {
  name: 'MaterialSymbols_400Regular_Filled',
  font: MaterialSymbols_400Regular_Filled,
} satisfies typeof bold;

export type IconName = { ios: SFSymbol; android: AndroidSymbol; androidFilled?: true };

// Decorative: the control around an icon carries the label.
export function Icon({
  name,
  color,
  size = 22,
  mirrorInRtl = false,
  testID,
}: {
  name: IconName;
  color: ColorValue;
  size?: number;
  mirrorInRtl?: boolean;
  testID?: string;
}) {
  const box = { height: size, width: size };
  // On Android the symbol is a font glyph in a Text, which the system font size scales while its box stays `size`: on a
  // phone set to a smaller or larger font the glyph came out smaller or bigger and pinned to the box's top-left corner.
  // Asking for size / fontScale gives a glyph of exactly `size` after that scaling.
  const { fontScale } = useWindowDimensions();
  const glyph = iconGlyphSize(size, Platform.OS, fontScale);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[box, centred, mirrorInRtl && I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : null]}
      testID={testID}
    >
      <SymbolView
        fallback={<View style={box} />}
        name={name}
        size={glyph}
        tintColor={color}
        weight={name.androidFilled ? { ios: 'regular', android: ANDROID_FILLED } : undefined}
      />
    </View>
  );
}

/** The size to ask the symbol for, so that after Android's font scaling the glyph is exactly `size`. */
export function iconGlyphSize(size: number, os: string, fontScale: number): number {
  return os === 'android' && fontScale > 0 ? size / fontScale : size;
}

const centred = { alignItems: 'center', justifyContent: 'center' } as const;
