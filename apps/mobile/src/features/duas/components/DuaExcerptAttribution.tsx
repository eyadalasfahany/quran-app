import { useTranslation } from 'react-i18next';

import { UiText } from '@/shared/ui';

/** The muted centred line «من حديث في HadeethEnc» under an excerpt's dua (screens/, #DuaExcerptDetail). */
export function DuaExcerptAttribution({ testID = 'dua-excerpt-attribution' }: { testID?: string }) {
  const { t } = useTranslation();

  return (
    <UiText align="center" testID={testID} tone="muted" variant="subhead">
      {t('duas.sourced.excerptFrom')}
    </UiText>
  );
}
