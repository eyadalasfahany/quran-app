import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MuhasabaSection } from './MuhasabaSection';

describe('MuhasabaSection', () => {
  it.each([true, false])('says whether it is open (%p) and shows its deeds only then', async (open) => {
    const onToggle = jest.fn();
    const view = await renderUi(
      <MuhasabaSection complete={false} countLabel="٥ من ٧" gold onToggle={onToggle} open={open} title="أعمال الجمعة">
        <Text>deed</Text>
      </MuhasabaSection>,
    );
    const header = view.getByRole('button', { name: 'أعمال الجمعة، ٥ من ٧' });
    expect(header.props.accessibilityState).toEqual({ expanded: open });
    expect(view.queryByText('deed') !== null).toBe(open);
    await fireEvent.press(header);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaSection.tsx')).toEqual([]);
  });
});
