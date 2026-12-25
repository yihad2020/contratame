import { fireEvent, render } from '@testing-library/react-native';

import { MarketplaceFilters } from '@/modules/marketplace/components/MarketplaceFilters';
import { emptyMarketplaceDraft } from '@/modules/marketplace/validation';

describe('MarketplaceFilters', () => {
  const baseProps = {
    draft: emptyMarketplaceDraft,
    errors: {},
    busy: false,
    onChange: jest.fn(),
    onApply: jest.fn(),
    onClear: jest.fn(),
    onClose: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  test('does not render modal content while closed', async () => {
    const screen = await render(<MarketplaceFilters {...baseProps} visible={false} />);
    expect(screen.queryByText('Filtrar trabajadores')).toBeNull();
  });

  test('renders responsive filter sections and exposes close, clear and apply actions', async () => {
    const screen = await render(<MarketplaceFilters {...baseProps} visible />);

    expect(screen.getByText('Zona')).toBeTruthy();
    expect(screen.getAllByText('Precio').length).toBeGreaterThan(0);
    expect(screen.getByText('Experiencia y disponibilidad')).toBeTruthy();
    expect(screen.getByText('Orden de resultados')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Limpiar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ver resultados' }));

    expect(baseProps.onClose).toHaveBeenCalledTimes(1);
    expect(baseProps.onClear).toHaveBeenCalledTimes(1);
    expect(baseProps.onApply).toHaveBeenCalledTimes(1);
  });

  test('IMP-073: the first tap on an option works while the keyboard is open', async () => {
    const screen = await render(<MarketplaceFilters {...baseProps} visible />);
    expect(screen.getByTestId('marketplace-filters-scroll').props.keyboardShouldPersistTaps).toBe('handled');
  });
});
