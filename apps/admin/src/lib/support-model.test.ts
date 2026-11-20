import { describe, expect, test } from 'vitest';

import { allowedSupportTransitions, isSupportCategory, supportCategoryLabels, validateSupportUpdate } from './support-model';

describe('IMP-030 ciclo de vida de consultas de soporte', () => {
  test('closed es terminal y resolved puede reabrirse', () => {
    expect(allowedSupportTransitions('closed')).toEqual([]);
    expect(allowedSupportTransitions('resolved')).toEqual(['in_review', 'closed']);
    expect(allowedSupportTransitions('open')).not.toContain('open');
  });

  test('exige mensaje al pedir información o resolver', () => {
    expect(validateSupportUpdate('open', 'waiting_user', '')).toEqual({ ok: false, error: 'Escribe un mensaje para el usuario.' });
    expect(validateSupportUpdate('in_review', 'resolved', '  Listo, resuelto.  ')).toEqual({ ok: true, status: 'resolved', message: 'Listo, resuelto.' });
  });

  test('rechaza transiciones no permitidas, estados desconocidos y actualizaciones vacías', () => {
    expect(validateSupportUpdate('closed', 'in_review', 'Reabrir')).toMatchObject({ ok: false });
    expect(validateSupportUpdate('open', 'deleted', null)).toMatchObject({ ok: false, error: 'Estado inválido.' });
    expect(validateSupportUpdate('in_review', 'in_review', '')).toMatchObject({ ok: false });
    expect(validateSupportUpdate('in_review', 'in_review', 'Seguimos revisando')).toMatchObject({ ok: true });
  });

  test('etiqueta las ocho categorías sin términos prohibidos', () => {
    expect(Object.keys(supportCategoryLabels)).toHaveLength(8);
    expect(isSupportCategory('security_scam')).toBe(true);
    expect(isSupportCategory('billing')).toBe(false);
    expect(Object.values(supportCategoryLabels).join(' ')).not.toMatch(/profesional|empleado/i);
  });
});
