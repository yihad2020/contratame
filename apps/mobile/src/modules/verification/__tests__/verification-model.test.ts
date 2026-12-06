import {
  WORKER_VERIFIED_LABEL,
  indexPublicWorkerVerifications,
  isWorkerVerified,
  normalizePublicWorkerVerifications,
} from '@/modules/verification/verification-model';

const approvedWorker = '11111111-1111-4111-8111-111111111111';
const otherWorker = '22222222-2222-4222-8222-222222222222';

describe('IMP-025 verificación gratuita del trabajador', () => {
  test('un trabajador aprobado devuelto como verificado muestra la verificación', () => {
    const index = indexPublicWorkerVerifications(normalizePublicWorkerVerifications([
      { worker_id: approvedWorker, is_verified: true },
    ]));
    expect(isWorkerVerified(index, approvedWorker)).toBe(true);
  });

  test('un trabajador ausente o no verificado nunca muestra la verificación', () => {
    const index = indexPublicWorkerVerifications(normalizePublicWorkerVerifications([
      { worker_id: otherWorker, is_verified: false },
      { worker_id: approvedWorker, is_verified: 'true' },
    ]));
    expect(isWorkerVerified(index, otherWorker)).toBe(false);
    expect(isWorkerVerified(index, approvedWorker)).toBe(false);
    expect(isWorkerVerified(index, '33333333-3333-4333-8333-333333333333')).toBe(false);
  });

  test('la verificación no conserva precio, vencimiento ni datos de certificación', () => {
    const [row] = normalizePublicWorkerVerifications([
      { worker_id: approvedWorker, is_verified: true, price_bob: 50, certification_expires_at: '2027-01-01T00:00:00Z' },
    ]);
    expect(Object.keys(row).sort()).toEqual(['is_verified', 'worker_id']);
  });

  test('descarta respuestas mal formadas', () => {
    expect(normalizePublicWorkerVerifications(null)).toEqual([]);
    expect(normalizePublicWorkerVerifications([null, { is_verified: true }])).toEqual([]);
  });

  test('la etiqueta es la verificación gratuita del trabajador, sin certificación ni pago', () => {
    expect(WORKER_VERIFIED_LABEL).toBe('Trabajador verificado');
    expect(WORKER_VERIFIED_LABEL).not.toMatch(/certificad|premium|pago|garant/i);
  });
});
