import { shareCardBackgroundKeys, shareCardPalettes, type ShareCardBackgroundKey } from '@quran/design-tokens';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2Card, V2GroupTitle } from '@/shared/ui';

import { paletteBackground, SWATCH_HAIRLINE, SWATCH_RING } from '../share-style';

// Frame AyahShareImage («الخلفية» row): 44 pt targets around a 34 pt swatch.
const TARGET = 44;
const SWATCH = 34;

/**
 * The six card backgrounds as radio buttons, in a card under a gold group title. The selected one has a gold ring with
 * a gap (frame AyahShareImage).
 */
export function ShareBackgroundPicker({
  value,
  onChange,
  testID = 'share-background',
}: {
  value: ShareCardBackgroundKey;
  onChange: (key: ShareCardBackgroundKey) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t('reader.share.background');

  return (
    <View style={{ gap: theme.space[2] }}>
      <V2GroupTitle title={label} tone="gold" />
      <V2Card style={{ paddingHorizontal: 8, paddingVertical: 6 }} testID={`${testID}-card`}>
        <View
          accessibilityLabel={label}
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          testID={testID}
        >
          {shareCardBackgroundKeys.map((key) => {
            const checked = key === value;
            return (
              <Pressable
                accessibilityLabel={t(`reader.share.bg.${key}`)}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                key={key}
                onPress={() => onChange(key)}
                style={{ alignItems: 'center', height: TARGET, justifyContent: 'center', width: TARGET }}
                testID={`${testID}-${key}`}
              >
                <View
                  testID={`${testID}-${key}-swatch`}
                  style={[
                    {
                      borderColor: SWATCH_HAIRLINE,
                      borderRadius: SWATCH / 2,
                      borderWidth: theme.stroke.hairline,
                      height: SWATCH,
                      width: SWATCH,
                    },
                    paletteBackground(shareCardPalettes[key]),
                    checked
                      ? { boxShadow: `0 0 0 3px ${theme.colors.surfaceRaised}, 0 0 0 5px ${SWATCH_RING}` }
                      : null,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </V2Card>
    </View>
  );
}
