import { useTranslation } from 'react-i18next';

import { ToggleRow, V2Card } from '@/shared/ui';

// Frame AyahShareImage («بواسطة تطبيق طيبة» row): a card 52 pt tall at least, 14 pt from its side. No space token
// matches, so it stays local.
const ROW_PADDING_X = 14;
const ROW_MIN_HEIGHT = 52;

/** The switch that adds «بواسطة تطبيق طيبة» to the image (ADR 0120 item 6), in a Redesign v2 card. */
export function ShareMarkToggle({
  value,
  onChange,
  testID = 'share-mark',
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <V2Card
      style={{ minHeight: ROW_MIN_HEIGHT, paddingHorizontal: ROW_PADDING_X, paddingVertical: 0 }}
      testID={`${testID}-card`}
    >
      <ToggleRow onValueChange={onChange} testID={testID} title={t('reader.share.markToggle')} value={value} />
    </V2Card>
  );
}
