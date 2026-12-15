import { fireEvent } from '@testing-library/react-native';
import { join } from 'node:path';
import type { ComponentProps } from 'react';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { configureUserDatabase } from '@/core/db/user/pragmas';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { renderUi } from '../../../../jest/render-ui';

import { PlayerFavoriteButton } from './PlayerFavoriteButton';

let mockUserDb: { executor: SqlExecutor } | undefined;

jest.mock('@/core/db/user/open', () => ({
  openUserDb: () => mockUserDb,
  useUserDb: () => ({ ready: true, error: null }),
}));

jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: (props: { name: unknown }) => createElement(View, { symbolName: props.name } as ComponentProps<typeof View>) };
});

beforeEach(() => {
  const opened = openNodeSqlite(':memory:');
  configureUserDatabase(opened.executor);
  applyContentMigrations(opened.executor, join(process.cwd(), 'src/core/db/user/migrations'));
  mockUserDb = { executor: opened.executor };
});

describe('PlayerFavoriteButton', () => {
  it('offers to add an unfavourite reciter, outline and unselected', async () => {
    const view = await renderUi(<PlayerFavoriteButton reciterId={30} />, { theme: 'dark' });
    const button = view.getByRole('button', { name: 'إضافة القارئ إلى المفضلة' });

    expect((button).props.accessibilityState).toMatchObject({ selected: false });
    expect(JSON.stringify(view.toJSON())).toContain('"ios":"heart"');
  });

  it('saves the reciter on press and then offers to remove', async () => {
    const view = await renderUi(<PlayerFavoriteButton reciterId={30} />, { theme: 'dark' });

    fireEvent.press(view.getByRole('button', { name: 'إضافة القارئ إلى المفضلة' }));

    const removeButton = await view.findByRole('button', { name: 'إزالة القارئ من المفضلة' });
    expect((removeButton).props.accessibilityState).toMatchObject({ selected: true });
    expect(JSON.stringify(view.toJSON())).toContain('"ios":"heart.fill"');
    expect(mockUserDb?.executor.get('SELECT 1 AS one FROM reciter_favorites WHERE reciter_id = 30')).toBeDefined();
  });

  it('removes the favourite on a second press', async () => {
    const view = await renderUi(<PlayerFavoriteButton reciterId={30} />, { theme: 'dark' });

    fireEvent.press(view.getByRole('button', { name: 'إضافة القارئ إلى المفضلة' }));
    fireEvent.press(await view.findByRole('button', { name: 'إزالة القارئ من المفضلة' }));

    expect((await view.findByRole('button', { name: 'إضافة القارئ إلى المفضلة' })).props.accessibilityState).toMatchObject({ selected: false });
  });

  it('is disabled with no reciter', async () => {
    const view = await renderUi(<PlayerFavoriteButton reciterId={null} />, { theme: 'dark' });

    expect(view.getByRole('button')).toBeDisabled();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerFavoriteButton.tsx')).toEqual([]);
  });
});
