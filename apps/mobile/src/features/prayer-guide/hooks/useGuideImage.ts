import { useEffect, useState } from 'react';

import { cachedGuideImage, ensureGuideImage, type GuideImageId } from '../data/images';

export type GuideImageState = { status: 'ready'; uri: string } | { status: 'loading' } | { status: 'unavailable' };

/**
 * The illustration for a step: ready from the device, loading while it downloads, unavailable when it cannot. A cached
 * file is read on render; only a download's result is kept in state, tagged with its id so a step change never shows the
 * previous step's outcome.
 */
export function useGuideImage(id: GuideImageId): GuideImageState {
  const [result, setResult] = useState<{ id: GuideImageId; state: GuideImageState } | null>(null);
  const cached = cachedGuideImage(id);

  useEffect(() => {
    if (cachedGuideImage(id) !== null) {
      return;
    }
    let active = true;
    ensureGuideImage(id).then(
      (uri) => active && setResult({ id, state: { status: 'ready', uri } }),
      () => active && setResult({ id, state: { status: 'unavailable' } }),
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (cached !== null) {
    return { status: 'ready', uri: cached };
  }
  return result?.id === id ? result.state : { status: 'loading' };
}
