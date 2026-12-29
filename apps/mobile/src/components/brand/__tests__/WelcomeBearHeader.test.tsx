import { render } from '@testing-library/react-native';

import { WelcomeBearHeader } from '@/components/brand/WelcomeBearHeader';

describe('IMP-033 WelcomeBearHeader', () => {
  test('the welcoming bear says the greeting with the wordmark accents', async () => {
    const screen = await render(<WelcomeBearHeader />);
    expect(screen.getByTestId('welcome-bear')).toBeTruthy();
    expect(screen.getByText('¡Bienvenido\nde nuevo!').props.allowFontScaling).toBe(false);
    expect(screen.getByLabelText('¡Bienvenido de nuevo!')).toBeTruthy();
  });
});
