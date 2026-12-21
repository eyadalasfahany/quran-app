import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import { SheetFrame } from './SheetFrame';

/** The mushaf download in progress (frame MushafOfferDownloading): one row with the pack, its status, a bar and stop. */
export function MushafOfferDownloading({
  title,
  subtitle,
  body,
  packName,
  statusLabel,
  progress,
  stopLabel,
  onStop,
  waitingWifiLabel,
  downloadWithDataLabel,
  onDownloadWithData,
  testID,
}: {
  title: string;
  subtitle: string;
  body: string;
  packName: string;
  statusLabel: string;
  progress: number;
  stopLabel: string;
  onStop: () => void;
  waitingWifiLabel?: string | null;
  downloadWithDataLabel?: string;
  onDownloadWithData?: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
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
          <View
            style={{
              alignItems: 'center',
              backgroundColor: theme.colors.surfacePage,
              borderColor: theme.colors.line,
              borderRadius: theme.radius.lg,
              borderWidth: 1,
              flexDirection: 'row',
              gap: theme.space[3],
              minHeight: theme.size.touchTarget + theme.space[8],
              paddingHorizontal: theme.space[3],
            }}
          >
            <View style={{ flex: 1, gap: theme.space[1] }}>
              <UiText variant="headline">{packName}</UiText>
              <UiText tone="muted" variant="label" weight={400}>
                {statusLabel}
              </UiText>
              <View
                accessible
                accessibilityLabel={statusLabel}
                accessibilityRole="progressbar"
                accessibilityValue={{ max: 100, min: 0, now: percent }}
                style={{
                  backgroundColor: theme.colors.fillSecondary,
                  borderRadius: theme.radius.progress,
                  height: theme.space[1],
                  marginTop: theme.space[1],
                  overflow: 'hidden',
                }}
                testID={testID === undefined ? undefined : `${testID}-progress`}
              >
                {/* `start` is the reading start, so the fill grows from the right in Arabic. */}
                <View
                  style={{
                    backgroundColor: theme.colors.brand,
                    bottom: 0,
                    position: 'absolute',
                    start: 0,
                    top: 0,
                    width: `${percent}%`,
                  }}
                />
              </View>
            </View>
            <Pressable
              accessibilityLabel={stopLabel}
              accessibilityRole="button"
              hitSlop={theme.space[1]}
              onPress={onStop}
              style={{
                alignItems: 'center',
                backgroundColor: theme.colors.surfaceRaised,
                borderColor: theme.colors.line,
                borderRadius: theme.size.touchTarget / 2,
                borderWidth: 1,
                height: theme.size.touchTarget,
                justifyContent: 'center',
                width: theme.size.touchTarget,
              }}
              testID={testID === undefined ? undefined : `${testID}-stop`}
            >
              <View style={{ backgroundColor: theme.colors.ink, borderRadius: theme.radius.progress, height: 12, width: 12 }} />
            </Pressable>
          </View>
          {waitingWifiLabel ? (
            <UiText align="center" tone="muted" variant="caption">
              {waitingWifiLabel}
            </UiText>
          ) : null}
          {onDownloadWithData !== undefined && downloadWithDataLabel !== undefined ? (
            <Button
              label={downloadWithDataLabel}
              onPress={onDownloadWithData}
              stretch
              testID={testID === undefined ? undefined : `${testID}-data`}
              variant="ghost"
            />
          ) : null}
        </View>
      </SheetFrame>
    </View>
  );
}
