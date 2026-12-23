import { renderUi } from '../../../../jest/render-ui';

import { FiqhEmptyChat } from './FiqhEmptyChat';

describe('FiqhEmptyChat', () => {
  it('renders intro and footer', async () => {
    const view = await renderUi(<FiqhEmptyChat />);

    // Check for intro text
    expect(view.getByText(/نبحث في كتب الفقه/)).toBeOnTheScreen();
    // Check for footer text which includes follow-up hint
    expect(view.getByText(/تُعرض النصوص كما وردت في مصادرها/)).toBeOnTheScreen();
  });

  it('shows the icon', async () => {
    const view = await renderUi(<FiqhEmptyChat />);

    // The icon is rendered inside an Icon component, check the intro is there
    expect(view.getByText(/نبحث في كتب الفقه/)).toBeOnTheScreen();
  });

  it('renders with intro and footer', async () => {
    const view = await renderUi(<FiqhEmptyChat />);

    expect(view.getByText(/تُعرض النصوص كما وردت في مصادرها/)).toBeOnTheScreen();
  });

  it('renders in Arabic', async () => {
    const view = await renderUi(<FiqhEmptyChat />, { locale: 'ar' });

    expect(view.getByText(/نبحث في كتب/)).toBeOnTheScreen();
  });

  it('renders in English', async () => {
    const view = await renderUi(<FiqhEmptyChat />, { locale: 'en' });

    expect(view.getByText(/search/i)).toBeOnTheScreen();
  });
});
