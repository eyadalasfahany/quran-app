import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import bold from 'expo-symbols/androidWeights/bold';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { I18nManager, View, type ColorValue } from 'react-native';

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
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[box, mirrorInRtl && I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : null]}
      testID={testID}
    >
      <SymbolView
        fallback={<View style={box} />}
        name={name}
        size={size}
        tintColor={color}
        weight={name.androidFilled ? { ios: 'regular', android: ANDROID_FILLED } : undefined}
      />
    </View>
  );
}
