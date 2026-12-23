import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { isReminderRoute, registerReminderDeepLinks, unregisterReminderDeepLinks } from './reminder-deeplink';

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
}));

function response(identifier: string, route: unknown) {
  return {
    notification: {
      request: {
        identifier,
        content: { data: { route } },
      },
    },
  } as unknown as Notifications.NotificationResponse;
}

function tapListener() {
  const listener = jest.mocked(Notifications.addNotificationResponseReceivedListener).mock.calls[0]?.[0];
  expect(listener).toBeDefined();
  return listener as (r: Notifications.NotificationResponse) => void;
}

describe('registerReminderDeepLinks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Registration is idempotent, so each test starts unregistered.
  afterEach(() => {
    unregisterReminderDeepLinks();
  });

  it('adds one tap listener however many times it is called', () => {
    registerReminderDeepLinks();
    registerReminderDeepLinks();
    registerReminderDeepLinks();

    expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
    expect(Notifications.getLastNotificationResponseAsync).toHaveBeenCalledTimes(1);
  });

  it('opens each tap once after repeated registration', () => {
    registerReminderDeepLinks();
    registerReminderDeepLinks();

    tapListener()(response('reminder-once', '/read/2:255'));

    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('removes the tap listener on unregister, so a later registration adds exactly one again', () => {
    const remove = jest.fn();
    jest.mocked(Notifications.addNotificationResponseReceivedListener).mockReturnValueOnce({ remove } as never);

    registerReminderDeepLinks();
    unregisterReminderDeepLinks();
    expect(remove).toHaveBeenCalledTimes(1);

    registerReminderDeepLinks();
    expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(2);
  });

  it('navigates to the reading position carried by the tapped reminder', () => {
    registerReminderDeepLinks();

    tapListener()(response('reminder-1', '/read/2:255'));

    expect(router.navigate).toHaveBeenCalledWith('/read/2:255');
  });

  it.each(['/settings', 'not-a-route', 42, undefined, '/azkarx', '/salahx', '/duasx', '/zakaty', 'azkar/category/morning'])(
    'ignores the payload route %s',
    (route) => {
      registerReminderDeepLinks();

      tapListener()(response('reminder-1', route));

      expect(router.navigate).not.toHaveBeenCalled();
    },
  );

  it.each(['/azkar/category/morning', '/azkar/entry/hisn-al-muslim%3Aentry-000075'])(
    'opens the Azkar reminder route %s',
    (route) => {
      registerReminderDeepLinks();

      // A distinct identifier per tap: the cold-start de-duplication is keyed by it.
      tapListener()(response(`azkar-${route}`, route));

      expect(router.navigate).toHaveBeenCalledWith(route);
    },
  );

  it('opens the prayer notification route /salah, the الصلاة screen', () => {
    registerReminderDeepLinks();

    tapListener()(response('prayer-1', '/salah'));

    expect(router.navigate).toHaveBeenCalledWith('/salah');
  });

  it('opens the zakat reminder route /zakat', () => {
    registerReminderDeepLinks();

    tapListener()(response('zakat-1', '/zakat'));

    expect(router.navigate).toHaveBeenCalledWith('/zakat');
  });

  it('recognises only the allowed prefixes', () => {
    expect(isReminderRoute('/salah')).toBe(true);
    expect(isReminderRoute('/salah/qibla')).toBe(false);
    expect(isReminderRoute('/salahx')).toBe(false);
    expect(isReminderRoute('/read/2:255')).toBe(true);
    expect(isReminderRoute('/azkar/category/morning')).toBe(true);
    expect(isReminderRoute('/duas/mine/edit?id=dua-1')).toBe(true);
    expect(isReminderRoute('/duasx')).toBe(false);
    expect(isReminderRoute('/sibha')).toBe(true);
    expect(isReminderRoute('/reminders')).toBe(true);
    expect(isReminderRoute('/zakat')).toBe(true);
    expect(isReminderRoute('/zakaty')).toBe(false);
    expect(isReminderRoute('/sibhax')).toBe(false);
    expect(isReminderRoute(null)).toBe(false);
  });

  it('recognises /fiqh only as an exact route', () => {
    expect(isReminderRoute('/fiqh')).toBe(true);
    expect(isReminderRoute('/fiqhx')).toBe(false);
    expect(isReminderRoute('/fiqh/x')).toBe(false);
  });

  it('opens the fiqh answer on tap at the fiqh tab, which has no public /fiqh route (ADR 0132)', () => {
    registerReminderDeepLinks();

    tapListener()(response('fiqh-1', '/fiqh'));

    expect(router.navigate).toHaveBeenCalledWith('/(main)/(fiqh)');
  });

  it('opens a khatma reminder only for exactly one plan id after /khatma/', () => {
    expect(isReminderRoute('/khatma/plan-1')).toBe(true);
    expect(isReminderRoute('/khatma')).toBe(false);
    expect(isReminderRoute('/khatma/')).toBe(false);
    expect(isReminderRoute('/khatma/plan-1/extra')).toBe(false);
    expect(isReminderRoute('/khatmax/plan-1')).toBe(false);
  });

  it('opens the khatma route on tap', () => {
    registerReminderDeepLinks();

    tapListener()(response('khatma-reminder-1', '/khatma/plan-1'));

    expect(router.navigate).toHaveBeenCalledWith('/khatma/plan-1');
  });

  it('opens the My Dua reminder route on tap', () => {
    registerReminderDeepLinks();

    tapListener()(response('dua-reminder-1', '/duas/mine/edit?id=dua-1'));

    expect(router.navigate).toHaveBeenCalledWith('/duas/mine/edit?id=dua-1');
  });

  it('swallows the cold-start duplicate of a tap, but not a later tap', () => {
    jest.useFakeTimers().setSystemTime(1_000);
    try {
      registerReminderDeepLinks();
      const listener = tapListener();

      listener(response('reminder-1', '/read/2:255'));
      listener(response('reminder-1', '/read/2:255'));
      expect(router.navigate).toHaveBeenCalledTimes(1);

      jest.setSystemTime(5_000);
      listener(response('reminder-1', '/read/2:255'));
      expect(router.navigate).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('opens a cold-start tap once when the listener also delivers it', async () => {
    jest
      .mocked(Notifications.getLastNotificationResponseAsync)
      .mockResolvedValueOnce(response('reminder-cold-dup', '/salah'));

    registerReminderDeepLinks();
    const listener = tapListener();
    listener(response('reminder-cold-dup', '/salah'));
    await Promise.resolve();

    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith('/salah');
  });

  it('opens a tap made while the app is in the foreground through the response listener', () => {
    registerReminderDeepLinks();

    tapListener()(response('reminder-foreground', '/azkar/category/morning'));

    expect(router.navigate).toHaveBeenCalledWith('/azkar/category/morning');
    expect(Notifications.getLastNotificationResponseAsync).toHaveBeenCalledTimes(1);
  });

  it('opens the route from the cold-start response', async () => {
    jest
      .mocked(Notifications.getLastNotificationResponseAsync)
      .mockResolvedValueOnce(response('reminder-cold', '/read/1:1'));

    registerReminderDeepLinks();
    await Promise.resolve();

    expect(router.navigate).toHaveBeenCalledWith('/read/1:1');
  });
});

function newsResponse(identifier: string, data: Record<string, unknown>) {
  return {
    notification: { request: { identifier, content: { data: { type: 'news', ...data } } } },
  } as unknown as Notifications.NotificationResponse;
}

// «أخبار طيبة» taps (ADR 0134): the payload names a destination from the «ما الجديد» list; anything unknown only opens the app.
describe('news taps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    unregisterReminderDeepLinks();
  });

  it('opens a verse destination at its verse key', () => {
    registerReminderDeepLinks();

    tapListener()(newsResponse('news-tafsir', { destination: 'tafsir', verse_key: '2:255' }));

    expect(router.navigate).toHaveBeenCalledWith('/tafsir/2:255');
  });

  it('opens a screen destination without a verse key', () => {
    registerReminderDeepLinks();

    tapListener()(newsResponse('news-seerah', { destination: 'seerah' }));

    expect(router.navigate).toHaveBeenCalledWith(expect.stringContaining('seerah'));
  });

  it('only opens the app for an unknown destination', () => {
    registerReminderDeepLinks();

    tapListener()(newsResponse('news-unknown', { destination: 'from_a_newer_server' }));

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('only opens the app when the destination is missing or not text', () => {
    registerReminderDeepLinks();

    tapListener()(newsResponse('news-missing', {}));
    tapListener()(newsResponse('news-number', { destination: 7 }));

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('only opens the app for a verse destination with no valid verse key', () => {
    registerReminderDeepLinks();

    tapListener()(newsResponse('news-bad-verse', { destination: 'tafsir', verse_key: '999:1' }));

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('opens the destination on a cold start, from the last response', async () => {
    jest.mocked(Notifications.getLastNotificationResponseAsync).mockResolvedValueOnce(
      newsResponse('news-cold', { destination: 'hadith' }),
    );
    registerReminderDeepLinks();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(router.navigate).toHaveBeenCalledWith(expect.stringContaining('hadith'));
  });
});
