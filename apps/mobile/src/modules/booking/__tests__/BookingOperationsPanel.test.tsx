import { fireEvent, render } from '@testing-library/react-native';

import { BookingOperationsPanel } from '@/modules/booking/components/BookingOperationsPanel';
import type { BookingOperations } from '@/modules/booking/types';

jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }));
jest.mock('@/modules/booking/booking-service', () => ({}));

const caseItem = (type: 'no_show' | 'dispute', reported_by_me: boolean, status = 'open') => ({
  id: `${type}-${reported_by_me}`, type, status, reported_by_me, category: null, created_at: '2026-12-25T10:00:00Z',
});
const operations = (my_cases: unknown[]) => ({
  can_cancel: true, can_reschedule: false, can_report_no_show: true, can_dispute: true, pending_proposal: null,
  schedule_history: [], cancellation_reason: null, cancelled_at: null, my_cases,
}) as unknown as BookingOperations;
const show = (my_cases: unknown[]) => render(<BookingOperationsPanel bookingId="b" onChanged={jest.fn()} operations={operations(my_cases)} />);

jest.setTimeout(30000);
describe('IMP-073 own and counterpart cases', () => {
  test('a case opened by the counterpart does not hide the own actions', async () => {
    const screen = await show([caseItem('no_show', false), caseItem('dispute', false)]);
    expect(screen.getByText('Reportar inasistencia')).toBeTruthy();
    expect(screen.getByText('Abrir disputa')).toBeTruthy();
    expect(screen.getAllByText(/reportada por la contraparte/)).toHaveLength(2);
  });

  test('an own open case blocks reporting the same thing twice', async () => {
    const screen = await show([caseItem('no_show', true), caseItem('dispute', true)]);
    expect(screen.queryByText('Reportar inasistencia')).toBeNull();
    expect(screen.queryByText('Abrir disputa')).toBeNull();
    expect(screen.getAllByText(/reportada por ti/)).toHaveLength(2);
  });

  test('an own closed dispute allows opening another one', async () => {
    const screen = await show([caseItem('dispute', true, 'resolved')]);
    expect(screen.getByText('Abrir disputa')).toBeTruthy();
  });

  test('the form can be scrolled while the keyboard is open', async () => {
    const screen = await show([]);
    await fireEvent.press(screen.getByText('Abrir disputa'));
    expect(screen.getByTestId('booking-operation-scroll').props.keyboardShouldPersistTaps).toBe('handled');
    expect(screen.getByPlaceholderText('Describe qué ocurrió')).toBeTruthy();
  });
});
