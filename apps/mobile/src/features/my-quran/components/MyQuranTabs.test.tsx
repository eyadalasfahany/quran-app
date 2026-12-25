import { fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { MyQuranTabs } from './MyQuranTabs';

describe('MyQuranTabs', () => {
  it.each(locales)('renders the five sections with «لوحتي» first (%s)', async (locale) => {
    const view = await renderUi(<MyQuranTabs onChange={jest.fn()} value="dashboard" />, { locale });
    const labels = {
      ar: ['لوحتي', 'العلامات', 'التظليلات', 'الملاحظات', 'الختمة'],
      en: ['Dashboard', 'Bookmarks', 'Highlights', 'Notes', 'Khatma'],
    }[locale];
    for (const label of labels) {
      expect(view.getByRole('tab', { name: label })).toBeOnTheScreen();
    }
  });

  it('marks the dashboard as the selected section by default', async () => {
    const view = await renderUi(<MyQuranTabs onChange={jest.fn()} value="dashboard" />);
    expect(view.getByRole('tab', { name: 'لوحتي' })).toBeSelected();
    expect(view.getByRole('tab', { name: 'العلامات' })).not.toBeSelected();
  });

  it('selects a section on press', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MyQuranTabs onChange={onChange} value="dashboard" />);
    fireEvent.press(view.getByRole('tab', { name: 'التظليلات' }));
    expect(onChange).toHaveBeenCalledWith('highlights');
  });

  it('selects the khatma tab on press', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MyQuranTabs onChange={onChange} value="bookmarks" />);
    fireEvent.press(view.getByRole('tab', { name: 'الختمة' }));
    expect(onChange).toHaveBeenCalledWith('khatma');
  });

  it('fills the row, so iOS keeps it at the right in Arabic on a wide window', async () => {
    const view = await renderUi(<MyQuranTabs onChange={jest.fn()} testID="tabs" value="dashboard" />);
    expect(StyleSheet.flatten(view.getByTestId('tabs-scroll').props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
  });

  it('names the row as a tab list', async () => {
    const view = await renderUi(<MyQuranTabs onChange={jest.fn()} value="dashboard" />);
    expect(view.getByLabelText('أقسام مصحفي')).toBeOnTheScreen();
  });
});
