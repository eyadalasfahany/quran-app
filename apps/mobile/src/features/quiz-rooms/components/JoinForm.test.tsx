import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { JoinForm } from './JoinForm';
import type { RoomIconName } from './types';

const BASE = {
  isPublic: false,
  taken: [] as RoomIconName[],
  icon: 'crescent' as RoomIconName,
  name: '',
  onIconChange: () => undefined,
  onNameChange: () => undefined,
};

describe('JoinForm', () => {
  it('shows the code and the room it found, the ten icons, and the optional name', async () => {
    await renderUi(<JoinForm {...BASE} code={<Text>FIXTURE code</Text>} found="غرفة الهلال · ٢ من ١٠" testID="join" />);
    expect(screen.getByText('رمز الغرفة')).toBeTruthy();
    expect(screen.getByText('FIXTURE code')).toBeTruthy();
    expect(screen.getByTestId('join-found')).toHaveTextContent('غرفة الهلال · ٢ من ١٠');
    expect(screen.getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByLabelText('اسمك (اختياري)')).toBeTruthy();
  });

  it('leaves out the code and the found line when they are not given', async () => {
    await renderUi(<JoinForm {...BASE} testID="join" />);
    expect(screen.queryByText('رمز الغرفة')).toBeNull();
    expect(screen.queryByTestId('join-found', { includeHiddenElements: true })).toBeNull();
  });

  it('dims the taken icons, and says they are taken', async () => {
    await renderUi(<JoinForm {...BASE} taken={['palm']} />);
    expect(screen.getByRole('radio', { name: 'النخلة، محجوزة' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'النخلة، محجوزة' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('radio', { name: 'الهلال' }).props.accessibilityState.checked).toBe(true);
  });

  it('reports a chosen icon', async () => {
    const onIconChange = jest.fn();
    await renderUi(<JoinForm {...BASE} onIconChange={onIconChange} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'القلم' }));
    expect(onIconChange).toHaveBeenCalledWith('pen');
  });

  it('reports the typed name', async () => {
    const onNameChange = jest.fn();
    await renderUi(<JoinForm {...BASE} onNameChange={onNameChange} />);
    fireEvent.changeText(screen.getByLabelText('اسمك (اختياري)'), 'سارة');
    expect(onNameChange).toHaveBeenCalledWith('سارة');
  });

  it('in a public room shows the icon name in place of the name field, and says why', async () => {
    await renderUi(<JoinForm {...BASE} isPublic testID="join" />);
    expect(screen.queryByLabelText('اسمك (اختياري)')).toBeNull();
    expect(screen.getByTestId('join-public')).toHaveTextContent(/ستظهر باسم «الهلال»/);
    expect(screen.getByText('في الغرف العامة تظهر أسماء الأيقونات فقط، فلا يرى الآخرون اسمك.')).toBeTruthy();
  });

  it('reads the English words in LTR', async () => {
    await renderUi(<JoinForm {...BASE} taken={['palm']} />, { locale: 'en' });
    expect(screen.getByRole('radio', { name: 'Palm, taken' })).toBeTruthy();
    expect(screen.getByText('Choose your icon')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'JoinForm.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
