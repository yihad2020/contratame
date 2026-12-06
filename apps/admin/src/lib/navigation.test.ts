import { describe, expect, test } from 'vitest';

import { adminNavItems } from './navigation';

describe('IMP-025 navegación del panel', () => {
  test('no muestra la entrada de certificaciones', () => {
    expect(adminNavItems.some((item) => /certificaci/i.test(item.label))).toBe(false);
    expect(adminNavItems.some((item) => item.href.startsWith('/certifications'))).toBe(false);
  });

  test('conserva la aprobación de trabajadores como acción de verificación', () => {
    expect(adminNavItems.map((item) => item.href)).toEqual(['/', '/worker-approvals', '/reports', '/support']);
  });

  test('IMP-030 agrega la cola de soporte', () => {
    expect(adminNavItems.find((item) => item.href === '/support')?.label).toBe('Soporte');
  });
});
