import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PublicRoomsEmpty } from './PublicRoomsEmpty';

describe('PublicRoomsEmpty', () => {
  it('says there are no public rooms and offers to make one', async () => {
    const onCreate = jest.fn();
    await renderUi(<PublicRoomsEmpty onCreate={onCreate} />);
    expect(screen.getByText('لا توجد غرف عامة الآن')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});
