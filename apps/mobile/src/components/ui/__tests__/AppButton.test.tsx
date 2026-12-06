import { fireEvent, render } from '@testing-library/react-native';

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
});
