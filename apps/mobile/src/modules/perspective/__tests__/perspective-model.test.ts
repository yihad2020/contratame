import { normalizeEligibility, perspectiveCopy, resolvePerspective } from '@/modules/perspective/perspective-model';

const workerId = 'e8100000-0000-4000-8000-000000000002';

describe('perspective model (RF-146)', () => {
  test('customer mode is the default and a stored worker preference needs eligibility', () => {
    expect(resolvePerspective(null, null)).toBe('customer');
    expect(resolvePerspective('worker', null)).toBe('customer');
    expect(resolvePerspective('worker', { isEligible: false, workerId: null })).toBe('customer');
    expect(resolvePerspective('worker', { isEligible: true, workerId })).toBe('worker');
    expect(resolvePerspective('customer', { isEligible: true, workerId })).toBe('customer');
    expect(resolvePerspective('admin', { isEligible: true, workerId })).toBe('customer');
  });

  test('normalizes the RPC row and rejects malformed eligibility', () => {
    expect(normalizeEligibility([{ is_eligible: true, worker_id: workerId }])).toEqual({ isEligible: true, workerId });
    expect(normalizeEligibility([{ is_eligible: true, worker_id: 'not-a-uuid' }])).toEqual({ isEligible: false, workerId: null });
    expect(normalizeEligibility([{ is_eligible: 'true', worker_id: workerId }])).toEqual({ isEligible: false, workerId: null });
    expect(normalizeEligibility([])).toEqual({ isEligible: false, workerId: null });
    expect(normalizeEligibility(null)).toEqual({ isEligible: false, workerId: null });
  });

  test('copy never uses forbidden role words', () => {
    const text = JSON.stringify(perspectiveCopy).toLowerCase();
    expect(text).not.toMatch(/profesional|empleado/);
  });
});
