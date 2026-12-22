import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { checkKhatmaReminderEnabled } from '../reminders/enable-check';
import { resyncKhatmaReminders } from '../reminders/resync';
import { useKhatmaReminders } from '../reminders/hooks';
import { saveKhatmaReminders, type KhatmaReminder } from '../reminders/repository';

import { LiveKhatmaReminders } from './LiveKhatmaReminders';

jest.mock('../reminders/hooks', () => ({ useKhatmaReminders: jest.fn() }));
jest.mock('../reminders/resync', () => ({ resyncKhatmaReminders: jest.fn() }));
jest.mock('../reminders/repository', () => ({
  ...jest.requireActual<typeof import('../reminders/repository')>('../reminders/repository'),
  saveKhatmaReminders: jest.fn(),
}));
jest.mock('../reminders/enable-check', () => ({ checkKhatmaReminderEnabled: jest.fn() }));

const STORED: KhatmaReminder = {
  id: 'stored',
  planId: 'plan-1',
  enabled: false,
  triggerType: 'clock',
  clockTime: '06:15',
  prayer: null,
  offsetMinutes: null,
  notificationIds: [],
  updatedAt: 1,
};

describe('LiveKhatmaReminders', () => {
  beforeEach(() => {
    jest.mocked(resyncKhatmaReminders).mockResolvedValue(undefined);
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('ok');
  });

  it('shows the stored reminders of the khatma', async () => {
    jest.mocked(useKhatmaReminders).mockReturnValue([STORED]);
    const view = await renderUi(<LiveKhatmaReminders planId="plan-1" />);

    expect(useKhatmaReminders).toHaveBeenCalledWith('plan-1');
    expect(view.getByTestId('khatma-reminders-add')).toBeOnTheScreen();
  });

  it('saves the whole next list and re-plans the notifications on a change', async () => {
    jest.mocked(useKhatmaReminders).mockReturnValue([STORED]);
    const view = await renderUi(<LiveKhatmaReminders planId="plan-1" />);

    fireEvent(view.getByRole('switch'), 'valueChange', true);

    await waitFor(() => expect(saveKhatmaReminders).toHaveBeenCalledWith('plan-1', [expect.objectContaining({ id: 'stored', enabled: true })]));
    expect(resyncKhatmaReminders).toHaveBeenCalledTimes(1);
  });
});
