import { fireEvent, render } from '@testing-library/react-native';

import { StyleSheet } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';

describe('AppButton accessibility', () => {
  test('keeps an accessible name and exposes busy/disabled state while loading', async () => {
    const onPress = jest.fn();
    const screen = await render(<AppButton label="Guardar cambios" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Guardar cambios, en progreso' });

    expect(button.props.accessibilityState).toEqual({ busy: true, disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  test('uses its visible label as the accessible name when ready', async () => {
    const onPress = jest.fn();
    const screen = await render(<AppButton label="Continuar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a long label shrinks inside the button instead of pushing the icon to the border', async () => {
    const screen = await render(<AppButton accessibilityLabel="Actualizar mi ubicación" icon="location" label="Actualizar ubicación" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Actualizar mi ubicación' })).toBeTruthy();
    const label = screen.getByText('Actualizar ubicación');
    expect(StyleSheet.flatten(label.props.style)).toEqual(expect.objectContaining({ flexShrink: 1 }));
    expect(StyleSheet.flatten(label.parent?.props.style)).toEqual(expect.objectContaining({ maxWidth: '100%' }));
  });
});
