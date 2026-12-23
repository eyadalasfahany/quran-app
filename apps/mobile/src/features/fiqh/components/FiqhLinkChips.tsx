// Frame FiqhChatAnswerLinks (screens/frames/fiqh): the row of reference buttons under a quote.
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { FiqhQuoteLink } from '../api/fiqh-api';
import type { TextLink } from '../utils/quoteLinks';

import { FiqhLinkChip } from './FiqhLinkChip';

/**
 * The row of reference buttons under a quote (frame gap: 4 pt between rows, 8 pt between buttons). One button per
 * distinct label, in the order the quote gives them: a verse cited twice shows one button. Renders nothing when there
 * are no links, so an old answer shows no row.
 */
export function FiqhLinkChips({
  links,
  onOpen,
  testID,
}: {
  links: readonly TextLink[];
  onOpen: (link: FiqhQuoteLink) => void;
  testID?: string;
}) {
  const theme = useTheme();
  if (links.length === 0) {
    return null;
  }

  const seen = new Set<string>();
  const distinct = links.filter((item) => {
    if (seen.has(item.label)) {
      return false;
    }
    seen.add(item.label);
    return true;
  });

  return (
    <View
      style={{ columnGap: theme.space[2], flexDirection: 'row', flexWrap: 'wrap', rowGap: theme.space[1] }}
      testID={testID}
    >
      {distinct.map((item, index) => (
        <FiqhLinkChip
          key={`${index}-${item.label}`}
          label={item.label}
          onPress={() => onOpen(item.link)}
          testID={testID === undefined ? undefined : `${testID}-${index}`}
        />
      ))}
    </View>
  );
}
