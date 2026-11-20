import { profileMenuGroups } from '@/modules/profile/profile-menu';

const rows = profileMenuGroups.flatMap((group) => group.rows);
const visibleText = profileMenuGroups.flatMap((group) => [group.label, ...group.rows.flatMap((row) => [row.title, row.subtitle])]);

describe('IMP-025 menú de Mi perfil', () => {
  test('ya no muestra la entrada de certificación pagada', () => {
    expect(visibleText.some((text) => /certificaci/i.test(text))).toBe(false);
    expect(rows.some((row) => row.href.includes('certification'))).toBe(false);
  });

  test('conserva el perfil laboral, favoritos y reportes, y agrega ayuda y soporte (IMP-030)', () => {
    expect(rows.map((row) => row.href)).toEqual(['/(app)/worker-onboarding', '/(app)/favorites', '/(app)/reports', '/(app)/help', '/(app)/support']);
  });

  test('usa la terminología de trabajador y no menciona precios', () => {
    expect(visibleText.some((text) => /profes+ional|empleado|premium|bs\s?\d/i.test(text))).toBe(false);
  });
});
