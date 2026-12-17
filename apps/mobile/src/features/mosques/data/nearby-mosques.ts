import { apiGet } from '@/core/api/client';

import type { MapPoint } from './qibla-line';

export type NearbyMosque = {
  id: string;
  name: string | null;
  lat: number;
  lng: number;
  distanceM: number;
};

export type NearbyMosques = {
  available: boolean;
  attribution: string;
  mosques: NearbyMosque[];
};

const UNAVAILABLE: NearbyMosques = { attribution: '', available: false, mosques: [] };

/** The mosque list from our API. A failure leaves the map up and does not invent mosques. */
export async function loadNearbyMosques(origin: MapPoint, signal?: AbortSignal): Promise<NearbyMosques> {
  try {
    const response = await apiGet('/mosques', {
      query: { lat: origin.lat, lng: origin.lng },
      signal,
    });
    if (!response.ok) {
      return UNAVAILABLE;
    }
    return parseNearbyMosques(await response.json());
  } catch {
    return UNAVAILABLE;
  }
}

export function parseNearbyMosques(body: unknown): NearbyMosques {
  if (body === null || typeof body !== 'object') {
    return UNAVAILABLE;
  }
  const record = body as { available?: unknown; attribution?: unknown; mosques?: unknown };
  if (record.available !== true || !Array.isArray(record.mosques)) {
    return { attribution: typeof record.attribution === 'string' ? record.attribution : '', available: false, mosques: [] };
  }
  const mosques = record.mosques.flatMap((item) => {
    const mosque = parseMosque(item);
    return mosque === null ? [] : [mosque];
  });
  return {
    attribution: typeof record.attribution === 'string' ? record.attribution : '',
    available: true,
    mosques,
  };
}

function parseMosque(item: unknown): NearbyMosque | null {
  if (item === null || typeof item !== 'object') {
    return null;
  }
  const row = item as { id?: unknown; name?: unknown; lat?: unknown; lng?: unknown; distance_m?: unknown };
  if (typeof row.id !== 'string' || typeof row.lat !== 'number' || typeof row.lng !== 'number' || typeof row.distance_m !== 'number') {
    return null;
  }
  return {
    distanceM: row.distance_m,
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    name: typeof row.name === 'string' && row.name !== '' ? row.name : null,
  };
}
