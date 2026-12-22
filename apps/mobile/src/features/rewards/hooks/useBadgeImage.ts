import { useEffect, useState } from 'react';

import { cachedBadgeImage, ensureBadgeImage, type BadgeArt, type BadgeTier } from '../art/badge-images';

export type BadgeImageState = {
  /** The local file URI once the sculpture is on the device, else null. */
  uri: string | null;
  /** True when it was already cached on mount: it shows at once, with no fade. */
  fromCache: boolean;
  /** True when the download failed. The next mount tries again. */
  failed: boolean;
};

const EMPTY: BadgeImageState = { uri: null, fromCache: false, failed: false };

function initialState(art: BadgeArt, tier: BadgeTier, enabled: boolean): BadgeImageState {
  if (!enabled) {
    return EMPTY;
  }
  const uri = cachedBadgeImage(art, tier);
  return uri === null ? EMPTY : { uri, fromCache: true, failed: false };
}

/**
 * The sculpture for an earned badge. Only what is shown is fetched: a locked badge (`enabled` false) never downloads.
 * A failure is not retried in a loop; the next mount of the component tries once more. Unmounting during a download
 * does not cancel it (the file still lands in the cache), it only stops the state update.
 */
export function useBadgeImage(art: BadgeArt, tier: BadgeTier, enabled: boolean): BadgeImageState {
  const key = `${art}-${tier}-${enabled}`;
  const [download, setDownload] = useState<{ key: string; state: BadgeImageState } | null>(null);
  const state = download !== null && download.key === key ? download.state : initialState(art, tier, enabled);

  useEffect(() => {
    if (!enabled || cachedBadgeImage(art, tier) !== null) {
      return undefined;
    }
    let active = true;
    ensureBadgeImage(art, tier).then(
      (uri) => {
        if (active) {
          setDownload({ key, state: { uri, fromCache: false, failed: false } });
        }
      },
      () => {
        if (active) {
          setDownload({ key, state: { uri: null, fromCache: false, failed: true } });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [art, tier, enabled, key]);

  return state;
}
