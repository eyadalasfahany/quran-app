import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import type { MapPoint } from '../data/qibla-line';

const STEP_METRES = 10;

/**
 * The reader's position as they move, or null before the first one. It runs the phone's location, so `active` must be
 * true only while the map is in view (ADR 0122). It never asks for permission.
 */
export function useLivePosition(active: boolean): MapPoint | null {
  const [point, setPoint] = useState<MapPoint | null>(null);

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let stopped = false;
    let subscription: Location.LocationSubscription | undefined;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: STEP_METRES, mayShowUserSettingsDialog: false }, ({ coords }) => {
      if (!stopped) {
        setPoint({ lat: coords.latitude, lng: coords.longitude });
      }
    })
      .then((value) => {
        subscription = value;
        if (stopped) {
          value.remove();
        }
      })
      // No live updates: the map keeps the position it opened with.
      .catch(() => undefined);
    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [active]);

  return point;
}
