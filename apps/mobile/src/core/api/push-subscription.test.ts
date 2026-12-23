import { deletePushSubscription, putPushSubscription } from './push-subscription';
import { apiDelete, apiPut } from './client';

jest.mock('./client', () => {
  const actual = jest.requireActual<typeof import('./client')>('./client');
  return { ...actual, apiPut: jest.fn(), apiDelete: jest.fn() };
});

const put = apiPut as jest.Mock;
const del = apiDelete as jest.Mock;

describe('push subscription API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends the token in the body of a PUT, never in the path', async () => {
    put.mockResolvedValue(new Response(null, { status: 204 }));

    await putPushSubscription('ExponentPushToken[t]', 'ios', 'ar');

    expect(put).toHaveBeenCalledWith('/push-subscription', { token: 'ExponentPushToken[t]', platform: 'ios', locale: 'ar' });
  });

  it('sends the token in the body of a DELETE', async () => {
    del.mockResolvedValue(new Response(null, { status: 204 }));

    await deletePushSubscription('ExponentPushToken[t]');

    expect(del).toHaveBeenCalledWith('/push-subscription', { token: 'ExponentPushToken[t]' });
  });

  it('throws on a refusal so the caller keeps the token queued', async () => {
    put.mockResolvedValue(new Response(JSON.stringify({ code: 'rate_limited' }), { status: 429 }));

    await expect(putPushSubscription('ExponentPushToken[t]', 'android', 'en')).rejects.toMatchObject({ status: 429 });
  });
});
