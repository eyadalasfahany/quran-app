import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomGoneNotice, type RoomGoneReason } from './RoomGoneNotice';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const REASONS: RoomGoneReason[] = ['closed', 'removed', 'playing', 'full', 'notFound', 'tooManyTries', 'offline', 'challengeEnded'];
const CLOSE = { closeLabel: 'إغلاق', onClose: () => undefined };

describe('RoomGoneNotice', () => {
  it.each(REASONS)('draws the scene with the title and the words of «%s», and the primary button', async (reason) => {
    await renderUi(<RoomGoneNotice {...CLOSE} primary={{ label: 'حسنًا', onPress: () => undefined }} reason={reason} testID="gone" />);
    expect(screen.getByRole('header')).toBeTruthy();
    expect(screen.getByTestId('gone-scene')).toBeTruthy();
    expect(screen.getByTestId('gone-primary')).toBeTruthy();
  });

  it('says the closed room in the same words whether the host closed it or it went idle', async () => {
    await renderUi(<RoomGoneNotice {...CLOSE} primary={{ label: 'أنشئ غرفة', onPress: () => undefined }} reason="closed" />);
    expect(screen.getByText('انتهت الغرفة')).toBeTruthy();
    expect(screen.getByText('أغلقها من أنشأها، أو بقيت بلا لاعبين، وحُذف كل ما فيها. يمكنك أن تنشئ غرفة جديدة وتدعو من تحب.')).toBeTruthy();
  });

  it('shows the two ways on and calls back for each', async () => {
    const onCreate = jest.fn();
    const onOther = jest.fn();
    await renderUi(
      <RoomGoneNotice {...CLOSE} primary={{ label: 'أنشئ غرفة', onPress: onCreate }} reason="closed" secondary={{ label: 'أدخل رمزًا آخر', onPress: onOther }} testID="gone" />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    fireEvent.press(screen.getByRole('button', { name: 'أدخل رمزًا آخر' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onOther).toHaveBeenCalledTimes(1);
  });
});
