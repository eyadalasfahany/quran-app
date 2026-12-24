import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { UiText } from '@/shared/ui/UiText';

import { normalizeCode } from '../copy/code';

const GROUP = 3;

/**
 * The room's six-digit code, always left to right and read digit by digit (a code is never a number to round or to
 * reverse). Shown in Amiri as the frame does, with a gap after the third digit; in Arabic the digits are Arabic-Indic.
 * One element for a screen reader, which reads the digits one by one.
 */
export function RoomCodeDigits({ code, testID = 'room-code-digits' }: { code: string; testID?: string }) {
  const locale = useLocale();
  const digits = normalizeCode(code).split('');

  return (
    <View
      accessible
      accessibilityLabel={digits.join(' ')}
      // Always left to right: in an RTL layout a row mirrors, and the code would read 916 482.
      style={{ alignItems: 'center', direction: 'ltr', flexDirection: 'row', gap: 17, justifyContent: 'center' }}
      testID={testID}
    >
      {[digits.slice(0, GROUP), digits.slice(GROUP)].map((half, group) => (
        <View key={group} style={{ flexDirection: 'row', gap: 3 }}>
          {half.map((digit, index) => (
            <UiText align="center" key={index} style={{ fontSize: 36, lineHeight: 52, minWidth: 22 }} variant="displayMd">
              {formatNumber(Number(digit), locale)}
            </UiText>
          ))}
        </View>
      ))}
    </View>
  );
}
