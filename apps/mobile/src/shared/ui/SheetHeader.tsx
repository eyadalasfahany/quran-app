import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { IconButton } from './IconButton';
import { UiText } from './UiText';

const CLOSE = { ios: 'xmark', android: 'close' } as const;

// The title row of a sheet or side panel, with its close button at the end.
// 'large' titles a whole sheet (Reader settings); 'compact' names the ayah a panel is about; 'display' is the Amiri title of the
// Seerah sheets (frames SeerahClusterSheet 22/28, SeerahMapKey 24/30) over a 13 pt subtitle.
export function SheetHeader({
  title,
  subtitle,
  size = 'large',
  displaySize = 22,
  onClose,
  closeLabel,
  closeTone = 'fill',
  testID,
}: {
  title: string;
  subtitle?: string | null;
  size?: 'large' | 'compact' | 'display';
  /** The Amiri title's size with `size="display"`; its line height is size + 6. */
  displaySize?: number;
  onClose?: () => void;
  closeLabel?: string;
  /** Close button fill: `fill` is fillSecondary (Ayah actions, Tafsir); `track` is fillTrack (Reader settings). */
  closeTone?: 'fill' | 'track';
  testID?: string;
}) {
  const theme = useTheme();
  // The Amiri title at 22 (SheetHeader v2, ADR 0116); `display` keeps its own size. The compact title stays UI text.
  const titleSize = size === 'display' ? displaySize : 22;

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }} testID={testID}>
      <View style={{ flex: 1 }}>
        <UiText
          accessibilityRole="header"
          style={size === 'compact' ? undefined : { fontSize: titleSize, lineHeight: titleSize + 6 }}
          testID={testID ? `${testID}-title` : undefined}
          variant={size === 'compact' ? 'headline' : 'displaySm'}
        >
          {title}
        </UiText>
        {subtitle ? (
          <UiText testID={testID ? `${testID}-subtitle` : undefined} tone="muted" variant={size === 'display' ? 'caption' : 'label'} weight={400}>
            {subtitle}
          </UiText>
        ) : null}
      </View>
      {onClose && closeLabel ? (
        <IconButton
          icon={CLOSE}
          iconSize={theme.size.closeGlyph}
          label={closeLabel}
          onPress={onClose}
          testID={testID ? `${testID}-close` : undefined}
          variant={closeTone === 'track' ? 'track' : 'filled'}
        />
      ) : null}
    </View>
  );
}
