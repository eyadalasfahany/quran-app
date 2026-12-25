import { autoNote, deedLink } from './deed-links';

const all = { azkar: true, duas: true };
const none = new Map<string, number>();

describe('deedLink', () => {
  it('opens each deed where the app holds it', () => {
    expect(deedLink('waking-dhikr', none, all)).toEqual({ href: '/azkar/read/after_waking', verb: 'start' });
    expect(deedLink('post-isha-dhikr', none, all)?.href).toBe('/azkar/read/after_prayer');
    expect(deedLink('surat-al-kahf', none, all)).toEqual({ href: '/read/18:1', verb: 'read' });
    expect(deedLink('prayer-on-prophet', none, all)).toEqual({ href: '/sibha', verb: 'start' });
    expect(deedLink('clothing-dhikr', none, all)?.verb).toBe('read');
  });

  it('has no link for a deed kept outside the app, or before its content is installed', () => {
    expect(deedLink('fajr', none, all)).toBeNull();
    expect(deedLink('morning-dhikr', none, { azkar: false, duas: true })).toBeNull();
    expect(deedLink('clothing-dhikr', none, { azkar: true, duas: false })).toBeNull();
  });
});

it('says where an automatic tick came from', () => {
  expect(['morning-dhikr', 'clothing-dhikr', 'prayer-on-prophet', 'surat-al-kahf', 'six-quarters'].map(autoNote)).toEqual(['autoAzkar', 'autoDuas', 'autoSibha', 'autoReading', 'autoReading']);
});
