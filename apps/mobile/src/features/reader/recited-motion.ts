import { useState } from 'react';

import { pillMove, type TokenRect } from './word-pill';

/**
 * How the recited pill moves and when its word turns to the brand ink (ADR 0039). `token` is the recited word's box, or
 * null until it is measured. A change of box (or of the ayah, `key`) is recorded during render, the React way to derive
 * state from props, so the move is taken from the previous box and never flips. The word is coloured once the pill has
 * arrived (`onArrive`, for the `recitedKey` of this word); a jump arrives at once.
 */
export function useRecitedMotion(
  key: string,
  recitedKey: string,
  token: TokenRect | null,
): { move: 'slide' | 'jump'; arrived: boolean; onArrive: () => void } {
  const [arrivedKey, setArrivedKey] = useState('');
  const [seen, setSeen] = useState<{ key: string; box: string; token: TokenRect | null; move: 'slide' | 'jump' }>({
    box: '',
    key: '',
    move: 'jump',
    token: null,
  });

  const tokenBox = token === null ? '' : `${token.line}:${token.x}:${token.y}:${token.width}:${token.height}`;
  const changed = seen.key !== key || seen.box !== tokenBox;
  const move = changed ? (seen.key === key ? pillMove(seen.token, token) : 'jump') : seen.move;
  if (changed) {
    setSeen({ box: tokenBox, key, move, token });
  }

  return {
    arrived: move === 'jump' || arrivedKey === recitedKey,
    move,
    onArrive: () => setArrivedKey(recitedKey),
  };
}
