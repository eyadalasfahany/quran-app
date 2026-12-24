import { Component, type ComponentType, type ReactNode } from 'react';
import { Platform } from 'react-native';

type Props = { children?: ReactNode; onDismiss?: () => void; visible?: boolean };

const PresetModal = jest.requireActual<{ default: ComponentType<Props> }>('@react-native/jest-preset/jest/mocks/Modal').default;

/** The preset's Modal, which also reports the end of its exit through `onDismiss`, as iOS does. */
export default class Modal extends Component<Props> {
  componentDidUpdate(before: Props) {
    if (Platform.OS === 'ios' && before.visible !== false && this.props.visible === false) {
      this.props.onDismiss?.();
    }
  }

  render() {
    return <PresetModal {...this.props} />;
  }
}
