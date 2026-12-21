import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import { MushafOfferInfoCard } from './MushafOfferInfoCard';
import { SheetFrame } from './SheetFrame';

/** The offer to download a riwayah's mushaf (frame MushafOffer): title, body, the info card, accept and decline. */
export function MushafOfferSheet({
  title,
  subtitle,
  body,
  rows,
  acceptLabel,
  declineLabel,
  errorLabel,
  onAccept,
  onDecline,
  testID,
}: {
  title: string;
  subtitle: string;
  body: string;
  rows: readonly { label: string; value: string }[];
  acceptLabel: string;
  declineLabel: string;
  /** The last install's failure, shown under the body. */
  errorLabel?: string | null;
  onAccept: () => void;
  onDecline: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View accessibilityLabel={title} accessibilityViewIsModal style={{ flex: 1 }} testID={testID}>
      <SheetFrame shape="full">
        <View style={{ flex: 1, gap: theme.space[3], paddingBottom: theme.space[4], paddingHorizontal: theme.space[5] }}>
          <View style={{ gap: theme.space[1] }}>
            <View accessible accessibilityRole="header">
              <UiText variant="title">{title}</UiText>
            </View>
            <UiText tone="muted" variant="label" weight={400}>
              {subtitle}
            </UiText>
          </View>
          <UiText variant="subhead">{body}</UiText>
          {errorLabel ? (
            <UiText tone="danger" variant="caption">
              {errorLabel}
            </UiText>
          ) : null}
          <MushafOfferInfoCard rows={rows} testID={testID === undefined ? undefined : `${testID}-rows`} />
          <Button
            label={acceptLabel}
            onPress={onAccept}
            size="regular"
            stretch
            testID={testID === undefined ? undefined : `${testID}-accept`}
            variant="primary"
          />
          <Button
            label={declineLabel}
            onPress={onDecline}
            stretch
            testID={testID === undefined ? undefined : `${testID}-decline`}
            variant="ghost"
          />
        </View>
      </SheetFrame>
    </View>
  );
}
