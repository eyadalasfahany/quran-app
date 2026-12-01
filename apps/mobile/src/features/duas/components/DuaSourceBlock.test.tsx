import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { DuaSourceBlock } from './DuaSourceBlock';

const REFERENCE = 'FIXTURE reference 1';

describe('DuaSourceBlock', () => {
  it('renders the reference as stored in Arabic', async () => {
    await renderUi(<DuaSourceBlock locale="ar" reference={REFERENCE} />);
    expect(screen.getByTestId('dua-source-block')).toBeOnTheScreen();
    expect(screen.getByText(REFERENCE)).toBeOnTheScreen();
  });

  it('reads «Source ·» before the reference in English', async () => {
    await renderUi(<DuaSourceBlock locale="en" reference={REFERENCE} />, { locale: 'en' });
    expect(screen.getByText(/Source ·/)).toBeOnTheScreen();
    expect(screen.getByText(REFERENCE)).toBeOnTheScreen();
  });

  it('renders the leading row above the source line', async () => {
    await renderUi(
      <DuaSourceBlock leading={<Text>FIXTURE leading 1</Text>} locale="en" reference={REFERENCE} />,
      { locale: 'en' },
    );
    const block = screen.getByTestId('dua-source-block');
    const leadingIndex = block.children.findIndex((child) => JSON.stringify(child).includes('FIXTURE leading 1'));
    const referenceIndex = block.children.findIndex((child) => JSON.stringify(child).includes(REFERENCE));
    expect(leadingIndex).toBeGreaterThanOrEqual(0);
    expect(leadingIndex).toBeLessThan(referenceIndex);
  });

  it('renders children after the source line', async () => {
    await renderUi(
      <DuaSourceBlock locale="ar" reference={REFERENCE}>
        <Text>FIXTURE child 1</Text>
      </DuaSourceBlock>,
    );
    expect(screen.getByText('FIXTURE child 1')).toBeOnTheScreen();
  });

  it('renders children without a reference', async () => {
    await renderUi(
      <DuaSourceBlock locale="ar" reference={null}>
        <Text>FIXTURE child 2</Text>
      </DuaSourceBlock>,
    );
    expect(screen.getByTestId('dua-source-block')).toBeOnTheScreen();
    expect(screen.queryByTestId('dua-source-block-reference')).toBeNull();
    expect(screen.getByText('FIXTURE child 2')).toBeOnTheScreen();
  });

  it('renders nothing when there is no reference and no content', async () => {
    await renderUi(<DuaSourceBlock locale="ar" reference={null} />);
    expect(screen.queryByTestId('dua-source-block')).toBeNull();
  });

  it('renders nothing when the only children are empty', async () => {
    await renderUi(
      <DuaSourceBlock locale="ar" reference={null}>
        {false}
        {null}
      </DuaSourceBlock>,
    );
    expect(screen.queryByTestId('dua-source-block')).toBeNull();
  });

  it('uses theme tokens rather than raw colours and no fixture text', () => {
    expect(rawColorLiteralsInFeature('src/features/duas/components/DuaSourceBlock.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/duas/components/DuaSourceBlock.tsx')).toEqual([]);
  });
});
