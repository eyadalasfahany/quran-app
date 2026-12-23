import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { IQAMAH_OFFSET_OPTIONS, type IqamahOffsetMinutes } from '@/features/salah/data/iqamah-offset';
import { Icon, SheetHeader, UiText, useContrastColors, type IconName } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * Fixed iqamah offset choices (ADR 0056). The app's sheet (ADR 0139) over Settings.
 */
export function IqamahOffsetSheet({
  visible,
  selected,
  onSelect,
  onClose,
  testID = 'iqamah-offset-sheet',
}: {
  visible: boolean;
  selected: IqamahOffsetMinutes;
  onSelect: (minutes: IqamahOffsetMinutes) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  // The hairlines strengthen under Increase Contrast (ADR 0012).
  const strokeColor = useContrastColors().cardStroke;

  return (
    <ModalSheet
      gap={theme.space[2]}
      header={({ close }) => (
        <SheetHeader closeLabel={t('common.cancel')} closeTone="track" onClose={close} testID={`${testID}-header`} title={t('salah.iqamahOffset.sheetTitle')} />
      )}
      onClose={onClose}
      surface="surfacePage"
      testID={testID}
      visible={visible}
    >
      {({ close }) =>
      IQAMAH_OFFSET_OPTIONS.map((minutes, index) => {
        const isSelected = minutes === selected;
        const label =
          minutes === 0
            ? t('salah.iqamahOffset.optionOff')
            : t('salah.iqamahOffset.after', { count: minutes, number: formatNumber(minutes, locale) });
        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, selected: isSelected }}
            key={minutes}
            onPress={() => {
              onSelect(minutes);
              close();
            }}
            style={{
              alignItems: 'center',
              borderBottomColor: strokeColor,
              borderBottomWidth: index < IQAMAH_OFFSET_OPTIONS.length - 1 ? theme.stroke.hairline : 0,
              flexDirection: 'row',
              gap: theme.space[3],
              minHeight: theme.size.touchTarget,
              paddingVertical: theme.space[2],
            }}
            testID={`${testID}-option-${minutes}`}
          >
            <UiText style={{ flex: 1 }} variant="body">
              {label}
            </UiText>
            {isSelected ? <Icon color={theme.colors.brand} name={CHECK} size={20} testID={`${testID}-check-${minutes}`} /> : null}
          </Pressable>
        );
      })
      }
    </ModalSheet>
  );
}
