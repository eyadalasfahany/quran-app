import { parseNearbyMosques } from './nearby-mosques';

describe('parseNearbyMosques', () => {
  it('keeps a null name null and the list order', () => {
    const parsed = parseNearbyMosques({
      attribution: '© OpenStreetMap contributors',
      available: true,
      mosques: [
        { distance_m: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' },
        { distance_m: 400, id: '2', lat: 30.06, lng: 31.49, name: null },
      ],
    });

    expect(parsed.available).toBe(true);
    expect(parsed.mosques.map((mosque) => mosque.name)).toEqual(['مسجد بلال بن رباح', null]);
    expect(parsed.mosques[0]?.distanceM).toBe(107);
  });

  it('treats a missing list as unavailable', () => {
    expect(parseNearbyMosques({ available: false, mosques: [] }).available).toBe(false);
    expect(parseNearbyMosques(null).mosques).toEqual([]);
  });
});
