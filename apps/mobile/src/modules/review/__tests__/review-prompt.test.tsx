import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';

import { ReviewPromptCard } from '@/modules/review/components/ReviewPromptCard';
import { normalizeRatingParam, resetDismissedReviewPrompts, usePendingReview } from '@/modules/review/pending-review';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

const row = (booking_id: string) => ({ booking_id, service_title: 'Grifería', worker_display_name: 'Ana P.', completed_at: '2026-12-01' });

beforeEach(() => {
  jest.clearAllMocks();
  resetDismissedReviewPrompts();
});

describe('IMP-071 review prompt', () => {
  test('a star opens the review with that rating and the button without one', async () => {
    const screen = await render(<ReviewPromptCard bookingId="b" serviceTitle="Grifería" workerName="Ana P." />);
    expect(screen.getByText('¿Cómo te fue con Ana P.?')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ahora no' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Calificar con 4 estrellas' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(app)/booking/[bookingId]/review', params: { bookingId: 'b', rating: '4' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Calificar servicio' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(app)/booking/[bookingId]/review', params: { bookingId: 'b' } });
  });

  test('dismissing lasts for the session but a newer job still asks', async () => {
    mockRpc.mockResolvedValue({ data: [row('one'), row('two')], error: null });
    const first = await renderHook(() => usePendingReview(true));
    await waitFor(() => expect(first.result.current.review?.bookingId).toBe('one'));
    await act(async () => { first.result.current.dismiss(); });
    expect(first.result.current.review).toBeNull();

    const again = await renderHook(() => usePendingReview(true));
    await act(async () => undefined);
    expect(again.result.current.review).toBeNull();

    mockRpc.mockResolvedValue({ data: [row('three'), row('one')], error: null });
    const later = await renderHook(() => usePendingReview(true));
    await waitFor(() => expect(later.result.current.review?.bookingId).toBe('three'));
  });

  test('is never requested in worker mode', async () => {
    const { result } = await renderHook(() => usePendingReview(false));
    expect(result.current.review).toBeNull();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  test.each([['3', 3], ['0', null], ['6', null], ['4.5', null], [undefined, null], [['5'], null]])('rating param %s is %s', (value, expected) => {
    expect(normalizeRatingParam(value as string | string[] | undefined)).toBe(expected);
  });
});
