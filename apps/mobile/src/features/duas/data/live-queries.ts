import { asc, desc, inArray } from 'drizzle-orm';

import type { UserDatabase } from '@/core/db/user/open';
import { duaFavorites, myDuas } from '@/core/db/user/schema';

export function liveMyDuasQuery(db: UserDatabase) {
  return db
    .select({
      id: myDuas.id,
      title: myDuas.title,
      body: myDuas.body,
      textSearch: myDuas.textSearch,
      createdAt: myDuas.createdAt,
      updatedAt: myDuas.updatedAt,
    })
    .from(myDuas)
    .orderBy(desc(myDuas.updatedAt), myDuas.id);
}

/** Dua favourites, newest first. */
export function liveDuaFavoritesQuery(db: UserDatabase) {
  return db
    .select({ duaKey: duaFavorites.duaKey, createdAt: duaFavorites.createdAt })
    .from(duaFavorites)
    .orderBy(desc(duaFavorites.createdAt), asc(duaFavorites.duaKey));
}

/** Whether any of the keys (a dua and its old aliases, ADR 0105) is a favourite. One key is the single-key form. */
export function liveIsDuaFavoriteQuery(db: UserDatabase, duaKeys: string | readonly string[]) {
  const keys = typeof duaKeys === 'string' ? [duaKeys] : [...duaKeys];
  return db
    .select({ duaKey: duaFavorites.duaKey })
    .from(duaFavorites)
    .where(inArray(duaFavorites.duaKey, keys))
    .limit(1);
}
