import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { ReturnToRoomCard } from './ReturnToRoomCard';

const BASE = {
  icon: 'crescent' as const,
  roomTitle: 'غرفة عمر',
  statusLine: 'يلعبون الآن · السؤال ٥ من ١٠',
};

describe('ReturnToRoomCard', () => {
  it('says the place is kept, which room, and where it is', async () => {
    await renderUi(<ReturnToRoomCard {...BASE} onLeave={jest.fn()} onReturn={jest.fn()} />);
    expect(screen.getByText('مكانك محفوظ')).toBeTruthy();
    expect(screen.getByText('غرفة عمر')).toBeTruthy();
    expect(screen.getByText('يلعبون الآن · السؤال ٥ من ١٠')).toBeTruthy();
  });

  it('returns or leaves', async () => {
    const onReturn = jest.fn();
    const onLeave = jest.fn();
    await renderUi(<ReturnToRoomCard {...BASE} onLeave={onLeave} onReturn={onReturn} />);
    fireEvent.press(screen.getByRole('button', { name: 'ارجع إلى الغرفة' }));
    fireEvent.press(screen.getByRole('button', { name: 'غادر الغرفة' }));
    expect(onReturn).toHaveBeenCalledTimes(1);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });
});
