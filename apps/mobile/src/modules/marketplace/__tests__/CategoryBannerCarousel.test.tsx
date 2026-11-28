import { fireEvent, render } from '@testing-library/react-native';

import { CategoryBannerCarousel } from '@/modules/marketplace/components/CategoryBannerCarousel';
import type { MarketplaceCategory } from '@/modules/marketplace/types';

const categories: MarketplaceCategory[] = [
  { id: 'electricidad', name: 'Electricidad', slug: 'electricidad', icon_key: 'bolt', sort_order: 10 },
  { id: 'plomeria', name: 'Plomería', slug: 'plomeria', icon_key: 'water', sort_order: 20 },
  { id: 'mecanica', name: 'Mecánica', slug: 'mecanica', icon_key: 'car', sort_order: 30 },
];

describe('CategoryBannerCarousel', () => {
  test('renders database categories as full banner actions and selects the pressed category', async () => {
    const onSelect = jest.fn();
    const screen = await render(
      <CategoryBannerCarousel categories={categories} selectedCategoryId="" onSelect={onSelect} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Explorar Electricidad' }));

    expect(screen.getByText('Electricidad')).toBeTruthy();
    expect(screen.getByText('Plomería')).toBeTruthy();
    expect(screen.queryByText('Mecánica')).toBeNull();
    expect(onSelect).toHaveBeenCalledWith('electricidad');
  }, 15000);

  test('announces the selected banner as a removable category filter', async () => {
    const screen = await render(
      <CategoryBannerCarousel categories={categories} selectedCategoryId="plomeria" onSelect={jest.fn()} />,
    );

    expect(screen.getByRole('button', { name: 'Quitar filtro Plomería' })).toBeTruthy();
    expect(screen.getByText('Mostrando trabajadores')).toBeTruthy();
  }, 15000);
});
