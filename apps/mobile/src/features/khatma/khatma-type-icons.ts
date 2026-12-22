import type { IconName } from '@/shared/ui';

import type { KhatmaType } from './data/model';

export const KHATMA_TYPE_ICONS: Record<KhatmaType, IconName> = {
  tilawah: { ios: 'book', android: 'menu_book' },
  review: { ios: 'repeat', android: 'repeat' },
  tadabbur: { ios: 'lightbulb', android: 'lightbulb' },
  listening: { ios: 'headphones', android: 'headphones' },
};
