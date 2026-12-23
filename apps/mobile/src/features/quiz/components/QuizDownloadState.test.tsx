import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { QuizDownload } from '../data/hooks/useQuizDownload';

import { QuizDownloadState } from './QuizDownloadState';

describe('QuizDownloadState', () => {
  it('while downloading: says so once, with no button', async () => {
    await renderUi(<QuizDownloadState download={{ status: 'downloading', retry: () => undefined }} />);
    expect(screen.getByText('جارٍ تحميل الأسئلة')).toBeTruthy();
    expect(screen.getByText('يحدث هذا مرة واحدة، ثم تعمل دون اتصال.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offline: the connection body and a retry button', async () => {
    const retry = jest.fn();
    await renderUi(<QuizDownloadState download={{ status: 'offline', retry } as QuizDownload} />);
    expect(screen.getByText('لم تُحمّل الأسئلة بعد')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('failed: the failure body and the retry button', async () => {
    await renderUi(<QuizDownloadState download={{ status: 'failed', retry: () => undefined }} />);
    expect(screen.getByText('تعذّر تحميل الأسئلة. حاول مرة أخرى.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeTruthy();
  });
});
