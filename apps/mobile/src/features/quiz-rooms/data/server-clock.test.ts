import { createServerClock, LONG_AWAY_MS, SAMPLE_WINDOW } from './server-clock';

/** A phone whose clock is one hour behind the server's. */
const SERVER_NOW = 1_800_000_000_000;
const PHONE_SKEW_MS = -3_600_000;

describe('server clock', () => {
  it('uses the phone clock when there are no samples', () => {
    let phone = SERVER_NOW + PHONE_SKEW_MS;
    const clock = createServerClock({ now: () => phone });
    expect(clock.serverNow()).toBe(phone);
    expect(clock.sampleCount).toBe(0);
    phone += 5;
    expect(clock.serverNow()).toBe(phone);
  });

  it('finds the server time of a phone clock an hour wrong', () => {
    let phone = SERVER_NOW + PHONE_SKEW_MS;
    const clock = createServerClock({ now: () => phone });
    // A request sent at phone time t, answered in 40 ms: the server read its clock in the middle of the trip.
    const sent = phone;
    phone += 40;
    clock.observe(SERVER_NOW + 20, sent, phone);

    expect(clock.serverNow()).toBe(SERVER_NOW + 40);
    phone += 1_000;
    expect(clock.serverNow()).toBe(SERVER_NOW + 1_040);
  });

  it('takes the sample with the smallest round trip, not the latest', () => {
    const clock = createServerClock({ now: () => 0 });
    clock.observe(1_000 + 500, 1_000, 1_900); // round trip 900, offset 500 - 450 = 50
    clock.observe(1_000 + 10, 1_000, 1_020); // round trip 20, offset 10 - 10 = 0
    clock.observe(1_000 + 900, 1_000, 2_000); // round trip 1000, offset 900 - 500 = 400

    expect(clock.serverNow()).toBe(0 + 0);
  });

  it('keeps only the last 8 samples', () => {
    const clock = createServerClock({ now: () => 0 });
    clock.observe(1_000, 0, 10); // the best sample, round trip 10, offset 995
    for (let index = 0; index < SAMPLE_WINDOW; index += 1) {
      clock.observe(0 + 2_000, 0, 100); // round trip 100, offset 1950
    }
    expect(clock.sampleCount).toBe(SAMPLE_WINDOW);
    expect(clock.serverNow()).toBe(1_950);
  });

  it('ignores a sample with a negative round trip or a bad server time', () => {
    const clock = createServerClock({ now: () => 0 });
    clock.observe(5, 100, 50);
    clock.observe(Number.NaN, 0, 10);
    expect(clock.sampleCount).toBe(0);
  });

  it('localTimeOf turns a server time into the phone clock reading', () => {
    let phone = SERVER_NOW + PHONE_SKEW_MS;
    const clock = createServerClock({ now: () => phone });
    clock.observe(SERVER_NOW, phone, phone);
    expect(clock.localTimeOf(SERVER_NOW + 5_000)).toBe(SERVER_NOW + 5_000 + PHONE_SKEW_MS);
  });

  it('reset forgets every sample', () => {
    const clock = createServerClock({ now: () => 0 });
    clock.observe(500, 0, 0);
    clock.reset();
    expect(clock.sampleCount).toBe(0);
    expect(clock.serverNow()).toBe(0);
  });

  it('a long pause is one minute or more', () => {
    expect(LONG_AWAY_MS).toBe(60_000);
  });
});
