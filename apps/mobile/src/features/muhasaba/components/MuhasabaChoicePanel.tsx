import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { MuhasabaCheckRow } from './MuhasabaCheckRow';

/** A bordered panel of deeds inside an open choice card (frame «MuhasabaSetupOpen»), named when the card has several. */
export function MuhasabaChoicePanel({
  title,
  deeds,
  onChange,
  testID,
}: {
  title?: string;
  deeds: readonly { key: string; label: string; on: boolean }[];
  onChange: (key: string, on: boolean) => void;
  testID: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ backgroundColor: colors.surfacePage, borderColor: useContrastColors().cardStroke, borderRadius: 16, borderWidth: theme.stroke.hairline, overflow: 'hidden' }}>
      {title ? (
        <UiText accessibilityRole="header" style={{ color: colors.goldInk, paddingBottom: 6, paddingHorizontal: theme.space[4], paddingTop: 10 }} variant="caption" weight={600}>
          {title}
        </UiText>
      ) : null}
      {/* Without a title, the first row's hairline would double the panel's own border. */}
      <View style={title ? undefined : { marginTop: -theme.stroke.hairline }}>
        {deeds.map((deed) => (
          <MuhasabaCheckRow done={deed.on} key={deed.key} label={deed.label} onChange={(on) => onChange(deed.key, on)} testID={`${testID}-${deed.key}`} />
        ))}
      </View>
    </View>
  );
}
