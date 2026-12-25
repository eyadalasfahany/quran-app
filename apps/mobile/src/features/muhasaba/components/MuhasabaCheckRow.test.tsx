import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { MuhasabaCheckRow } from './MuhasabaCheckRow';

describe('MuhasabaCheckRow', () => {
  it('is a checkbox that gives the opposite of its state', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaCheckRow done={false} label="الوتر" onChange={onChange} />);
    const box = view.getByRole('checkbox', { name: 'الوتر' });
    expect(box.props.accessibilityState).toEqual({ checked: false });
    await fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('says where an automatic tick came from', async () => {
    const view = await renderUi(<MuhasabaCheckRow done label="أذكار الصباح" note="أتممتها في الأذكار" onChange={jest.fn()} />);
    expect(view.getByRole('checkbox', { name: 'أذكار الصباح، أتممتها في الأذكار' }).props.accessibilityState).toEqual({ checked: true });
  });

  it('keeps the link apart from the tick, 44 pt or more', async () => {
    const onChange = jest.fn();
    const onPress = jest.fn();
    const view = await renderUi(<MuhasabaCheckRow action={{ label: 'اقرأ', onPress }} done={false} label="سورة الكهف" onChange={onChange} />);
    const link = view.getByRole('button', { name: 'اقرأ سورة الكهف' });
    expect(flatStyle(link.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaCheckRow.tsx')).toEqual([]);
  });
});
