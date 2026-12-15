import { useCallback, useState } from 'react';

import { isReciterFavourite, toggleReciterFavourite } from '../data/reciter-favorites';

function readFavourite(reciterId: number | null): boolean {
  return reciterId === null ? false : isReciterFavourite(reciterId);
}

/**
 * The reciter's favourite state and a toggle. The state is read from user.db and kept after a toggle. A different
 * reciter reads its own state during render, so the first frame already shows the right heart.
 */
export function useReciterFavourite(reciterId: number | null): [boolean, () => void] {
  const [known, setKnown] = useState(() => ({ reciterId, value: readFavourite(reciterId) }));
  const value = known.reciterId === reciterId ? known.value : readFavourite(reciterId);

  const toggle = useCallback(() => {
    if (reciterId !== null) {
      setKnown({ reciterId, value: toggleReciterFavourite(reciterId) });
    }
  }, [reciterId]);

  return [value, toggle];
}
