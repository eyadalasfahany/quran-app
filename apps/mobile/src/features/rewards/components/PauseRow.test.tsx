import { act, fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PauseRow } from './PauseRow';

const base = { activeUntil: null, needsReading: false, onStart: jest.fn(), onEnd: jest.fn() };

describe('PauseRow', () => {
  it('shows the title and the body, and opens the day picker when pressed', async () => {
    const screen = await renderUi(<PauseRow {...base} />);
    expect(screen.getByText('عذر')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: '١' })).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'عذر' }));
    });
    expect(screen.getByRole('radio', { name: '١' })).toBeTruthy();
  });

  it('starts a pause with the chosen days', async () => {
    const onStart = jest.fn();
    const screen = await renderUi(<PauseRow {...base} onStart={onStart} />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'عذر' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: '٢' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('pause-start'));
    });
    expect(onStart).toHaveBeenCalledWith(2);
  });

  it('shows the end date and an end button while a pause runs, with no picker', async () => {
    const onEnd = jest.fn();
    const screen = await renderUi(<PauseRow {...base} activeUntil="٢٤ ديسمبر" onEnd={onEnd} />);
    expect(screen.getByText('حتى ٢٤ ديسمبر')).toBeTruthy();
    fireEvent.press(screen.getByTestId('pause-end'));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('explains a refused start when a page is needed first', async () => {
    const screen = await renderUi(<PauseRow {...base} needsReading />);
    expect(screen.getByText('اقرأ صفحة أولًا، ثم يمكنك بدء عذر جديد.')).toBeTruthy();
  });

  it('reports its expanded state to screen readers', async () => {
    const screen = await renderUi(<PauseRow {...base} />);
    const row = screen.getByRole('button', { name: 'عذر' });
    expect(row.props.accessibilityState.expanded).toBe(false);
    await act(async () => {
      fireEvent.press(row);
    });
    expect(screen.getByRole('button', { name: 'عذر' }).props.accessibilityState.expanded).toBe(true);
  });
});
