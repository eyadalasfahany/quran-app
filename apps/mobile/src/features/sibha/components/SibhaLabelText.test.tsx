import { displayFontFamilies } from '@/core/theme';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { SibhaLabelText } from './SibhaLabelText';

describe('SibhaLabelText', () => {
  it('renders the label as a header', async () => {
    const view = await renderUi(<SibhaLabelText label="تسمية تجريبية" />);

    expect(view.getByRole('header', { name: 'تسمية تجريبية' })).toBeOnTheScreen();
  });

  it('is one line in Amiri Bold, 30 pt on a 56 pt line, centred', async () => {
    const view = await renderUi(<SibhaLabelText label="تسمية تجريبية" />);
    const text = view.getByTestId('sibha-label-text');

    expect(text.props.numberOfLines).toBe(1);
    expect(flatStyle(text.props.style)).toMatchObject({
      fontFamily: displayFontFamilies[700],
      fontSize: 30,
      lineHeight: 56,
      textAlign: 'center',
    });
  });
});
