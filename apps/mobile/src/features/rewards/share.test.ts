import { Share } from 'react-native';

import { shareBadge, shareStreak, SHARE_WEBSITE_URL } from './share';

describe('text share', () => {
  let share: jest.SpyInstance;

  beforeEach(() => {
    share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  });

  afterEach(() => {
    share.mockRestore();
  });

  it('shares a badge title with the invitation and the website link on its own line', () => {
    shareBadge('وسام تجريبي');
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain('وسام تجريبي');
    expect(message.endsWith(`\n${SHARE_WEBSITE_URL}`)).toBe(true);
  });

  it('shares the reading streak with its length in days', () => {
    shareStreak('reading', 14);
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain('١٤');
    expect(message.endsWith(`\n${SHARE_WEBSITE_URL}`)).toBe(true);
  });

  it('shares the Azkar streak with its own sentence', () => {
    shareStreak('azkar', 8);
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain('أذكار الصباح والمساء');
  });

  it('swallows a rejected share so a cancelled sheet never throws', async () => {
    share.mockRejectedValueOnce(new Error('cancelled'));
    expect(() => shareBadge('x')).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
