import type { ReactNode } from 'react';

import { V2ListGroup } from '@/shared/ui';

/**
 * The bordered card that holds the goal rows (ADR 0116, the v2 list group): a raised surface with a hairline, the rows
 * divided by a full-width hairline (the frame: the rows have no icon). The group draws the dividers, so a row that does not take a
 * separator (the Settings reminder row) still sits in the list.
 */
export function GoalsListCard({ children, testID = 'goals-list' }: { children: ReactNode; testID?: string }) {
  return <V2ListGroup dividers="full" testID={testID}>{children}</V2ListGroup>;
}
