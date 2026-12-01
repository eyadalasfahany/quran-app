import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { DuaInstructionLine } from './DuaInstructionLine';

const TEXT = 'FIXTURE instruction 1 — not a dua';

describe('DuaInstructionLine', () => {
  it('renders the instruction text', async () => {
    await renderUi(<DuaInstructionLine text={TEXT} />);
    expect(screen.getByTestId('dua-instruction-line')).toBeOnTheScreen();
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('is a muted, centred, RTL caption', async () => {
    await renderUi(<DuaInstructionLine text={TEXT} />);
    const style = StyleSheet.flatten(screen.getByText(TEXT).props.style);
    expect(style.textAlign).toBe('center');
    expect(style.writingDirection).toBe('rtl');
    expect(style.fontSize).toBe(13);
  });

  it('renders nothing when the text is blank', async () => {
    await renderUi(<DuaInstructionLine text="  " />);
    expect(screen.queryByTestId('dua-instruction-line')).toBeNull();
  });

  it('renders under English layout', async () => {
    await renderUi(<DuaInstructionLine text={TEXT} />, { locale: 'en' });
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('uses no raw colour or fixture text in source', () => {
    expect(featureComponentLiterals('features/duas/components/DuaInstructionLine.tsx')).toEqual([]);
  });
});
