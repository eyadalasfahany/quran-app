import { useTranslation } from 'react-i18next';

import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { SheetHeader, V2ListGroup, V2ListRow, type IconName } from '@/shared/ui';

const TEXT_ICON: IconName = { ios: 'text.alignright', android: 'notes' };
const TAFSIR_ICON: IconName = { ios: 'book', android: 'menu_book' };
const IMAGE_ICON: IconName = { ios: 'photo', android: 'image' };

/**
 * Asks how to share the ayah: as text, with the selected tafsir, or as an image (ADR 0120). The app's sheet
 * (ADR 0139): a header, and one group of rows in the green tone. The tafsir row is present only when
 * a selected tafsir is installed and this ayah has a passage. Tapping the scrim, back or close calls onCancel.
 */
export function ShareChoiceSheet({
  visible,
  subtitle,
  onShareText,
  onShareTafsir,
  tafsirTitle,
  tafsirHint,
  onShareImage,
  onCancel,
  onDismiss,
  testID = 'share-choice',
}: {
  visible: boolean;
  subtitle: string;
  onShareText: () => void;
  /** Set when the selected tafsir is installed and this ayah has a passage. The row is hidden otherwise. */
  onShareTafsir?: () => void;
  tafsirTitle?: string;
  tafsirHint?: string;
  onShareImage: () => void;
  onCancel: () => void;
  /** iOS calls this after the sheet has left the screen, so a share sheet can present. */
  onDismiss?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <ModalSheet
      header={({ close }) => (
        <SheetHeader
          closeLabel={t('reader.share.close')}
          onClose={close}
          size="compact"
          subtitle={subtitle}
          testID={`${testID}-header`}
          title={t('reader.share.choiceTitle')}
        />
      )}
      onClose={onCancel}
      onHidden={onDismiss}
      testID={testID}
      visible={visible}
    >
      {({ closeThen }) => (
        <V2ListGroup testID={`${testID}-options`}>
          <V2ListRow
            icon={TEXT_ICON}
            onPress={onShareText}
            subtitle={t('reader.share.asTextHint')}
            testID={`${testID}-text`}
            title={t('reader.share.asText')}
            tone="green"
          />
          {onShareTafsir !== undefined && tafsirTitle !== undefined && tafsirHint !== undefined ? (
            <V2ListRow
              icon={TAFSIR_ICON}
              onPress={onShareTafsir}
              subtitle={tafsirHint}
              testID={`${testID}-tafsir`}
              title={tafsirTitle}
              tone="green"
            />
          ) : null}
          <V2ListRow
            icon={IMAGE_ICON}
            onPress={() => closeThen(onShareImage)}
            subtitle={t('reader.share.asImageHint')}
            testID={`${testID}-image`}
            title={t('reader.share.asImage')}
            tone="green"
          />
        </V2ListGroup>
      )}
    </ModalSheet>
  );
}
