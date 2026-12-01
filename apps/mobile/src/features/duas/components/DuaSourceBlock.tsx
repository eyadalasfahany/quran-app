import { Children, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/**
 * The source block under a sourced dua (screens/, #DuaSourcedDetail): a hairline, then the optional `leading` row (the
 * English «Show Arabic» switch sits above the source line), the source line, then `children` (attribution and link rows).
 * Arabic shows the stored reference as is; English reads «Source · {reference}» with the reference in an RTL run.
 * Renders nothing, hairline included, when there is no reference and nothing to show.
 */
export function DuaSourceBlock({
  reference,
  locale,
  leading,
  children,
  testID = 'dua-source-block',
}: {
  reference: string | null;
  locale: 'ar' | 'en';
  leading?: ReactNode;
  children?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  const hasLeading = Children.toArray(leading).length > 0;
  const hasChildren = Children.toArray(children).length > 0;
  if (reference === null && !hasLeading && !hasChildren) {
    return null;
  }

  return (
    <View
      style={{
        borderTopColor: colors.line,
        borderTopWidth: theme.stroke.hairline,
        gap: 14,
        paddingTop: 14,
      }}
      testID={testID}
    >
      {leading}
      {reference === null ? null : (
        <UiText align="center" testID={`${testID}-reference`} tone="muted" variant="subhead">
          {locale === 'en' ? (
            <>
              {`${t('duas.sourced.sourcePrefix')} `}
              <Text style={{ writingDirection: 'rtl' }}>{reference}</Text>
            </>
          ) : (
            reference
          )}
        </UiText>
      )}
      {children}
    </View>
  );
}
