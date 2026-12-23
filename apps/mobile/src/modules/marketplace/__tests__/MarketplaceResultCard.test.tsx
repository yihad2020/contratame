import { fireEvent, render } from '@testing-library/react-native';

import { MarketplaceResultCard } from '@/modules/marketplace/components/MarketplaceResultCard';
import type { MarketplaceResult } from '@/modules/marketplace/types';

jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: jest.fn().mockResolvedValue(null),
}));

const result: MarketplaceResult = {
  worker_id: '41000000-0000-4000-8000-000000000001',
  display_name: 'Miguel R.',
  professional_bio: 'Trabajo seguro y ordenado.',
  years_experience: 8,
  public_area_label: 'Centro',
  city: 'Santa Cruz',
  department: 'Santa Cruz',
  service_radius_m: 10000,
  service_id: '42000000-0000-4000-8000-000000000001',
  category_id: '43000000-0000-4000-8000-000000000001',
  category_name: 'Electricidad',
  category_slug: 'electricidad',
  service_title: 'Diagnóstico eléctrico',
  service_description: 'Diagnóstico de fallas eléctricas y evaluación del trabajo requerido.',
  pricing_type: 'quote',
  price_bob: null,
  distance_m: null,
  total_count: 1,
  is_verified: true,
};

describe('MarketplaceResultCard', () => {
  test('presents truthful worker details and opens the selected profile', async () => {
    const onOpen = jest.fn();
    const screen = await render(<MarketplaceResultCard result={result} onOpen={onOpen} />);

    expect(screen.getByText('Trabajador verificado')).toBeTruthy();
    expect(screen.getByText('Electricidad')).toBeTruthy();
    expect(screen.getByText('Diagnóstico eléctrico')).toBeTruthy();
    expect(screen.getByText('8 años de experiencia')).toBeTruthy();
    expect(screen.getByText('Precio según cotización')).toBeTruthy();
    expect(screen.getByText('Ver perfil')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil de Miguel R.' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  }, 15000);

  test('shows the reason for a related match and a rating only when it exists', async () => {
    const related = { ...result, match_cue: 'Relacionado con «enchufe»' };
    const screen = await render(<MarketplaceResultCard rating={{ average: 4.75, count: 1 }} result={related} onOpen={jest.fn()} />);
    expect(screen.getByText('Relacionado con «enchufe»')).toBeTruthy();
    expect(screen.getByLabelText('Calificación 4.8 de 5, 1 reseña')).toBeTruthy();
    await screen.rerender(<MarketplaceResultCard result={result} onOpen={jest.fn()} />);
    expect(screen.queryByText(/Relacionado con/)).toBeNull();
    expect(screen.queryByLabelText(/Calificación/)).toBeNull();
  }, 15000);
});
