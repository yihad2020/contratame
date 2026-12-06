import { fireEvent, render } from '@testing-library/react-native';

import { HelpLauncher } from '@/components/ui/HelpLauncher';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...args: unknown[]) => mockPush(...args) } }));

describe('HelpLauncher', () => {
  beforeEach(() => mockPush.mockClear());

  test('is an accessible help action and opens the existing help center', async () => {
    const screen = await render(<HelpLauncher />);
    const launcher = screen.getByRole('button', { name: '¿Necesitas ayuda?' });

    await fireEvent.press(launcher);

    expect(mockPush).toHaveBeenCalledWith('/(app)/help');
  });
});
