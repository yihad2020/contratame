import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { PerspectiveSwitch } from '@/modules/perspective/components/PerspectiveSwitch';
import { PerspectiveProvider, usePerspective } from '@/modules/perspective/perspective-context';

const mockAuth = { state: 'active', user: { id: 'e8000000-0000-4000-8000-000000000002' } as { id: string } | null };
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => mockAuth }));

const mockEligibility = jest.fn();
const mockReadStored = jest.fn();
const mockWriteStored = jest.fn();
jest.mock('@/modules/perspective/perspective-service', () => ({
  getMyWorkerModeEligibility: () => mockEligibility(),
  readStoredPerspective: (id: string) => mockReadStored(id),
  writeStoredPerspective: (id: string, value: string) => mockWriteStored(id, value),
}));

const workerId = 'e8100000-0000-4000-8000-000000000002';
const wrapper = ({ children }: PropsWithChildren) => <PerspectiveProvider>{children}</PerspectiveProvider>;

let appStateListener: ((state: AppStateStatus) => void) | null = null;

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.state = 'active';
  mockAuth.user = { id: 'e8000000-0000-4000-8000-000000000002' };
  mockWriteStored.mockResolvedValue(undefined);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: jest.fn() } as never;
  });
});

describe('PerspectiveProvider (RF-146..RF-150)', () => {
  test('customer-only accounts stay in customer mode and cannot switch', async () => {
    mockReadStored.mockResolvedValue(null);
    mockEligibility.mockResolvedValue({ isEligible: false, workerId: null });
    const { result } = await renderHook(() => usePerspective(), { wrapper });
    await waitFor(() => expect(mockEligibility).toHaveBeenCalled());
    await waitFor(() => expect(result.current.checking).toBe(false));
    expect(result.current.perspective).toBe('customer');
    expect(result.current.canUseWorkerMode).toBe(false);
    let changed = true;
    await act(async () => { changed = await result.current.setPerspective('worker'); });
    expect(changed).toBe(false);
    expect(result.current.perspective).toBe('customer');
    expect(mockWriteStored).not.toHaveBeenCalled();
  });

  test('approved workers restore the remembered worker mode and can switch back', async () => {
    mockReadStored.mockResolvedValue('worker');
    mockEligibility.mockResolvedValue({ isEligible: true, workerId });
    const { result } = await renderHook(() => usePerspective(), { wrapper });
    await waitFor(() => expect(result.current.perspective).toBe('worker'));
    await act(async () => { await result.current.setPerspective('customer'); });
    expect(result.current.perspective).toBe('customer');
    expect(mockWriteStored).toHaveBeenCalledWith('e8000000-0000-4000-8000-000000000002', 'customer');
  });

  test('a stored worker preference without approval falls back to customer mode', async () => {
    mockReadStored.mockResolvedValue('worker');
    mockEligibility.mockResolvedValue({ isEligible: false, workerId: null });
    const { result } = await renderHook(() => usePerspective(), { wrapper });
    await waitFor(() => expect(mockWriteStored).toHaveBeenCalledWith('e8000000-0000-4000-8000-000000000002', 'customer'));
    expect(result.current.perspective).toBe('customer');
  });

  test('an eligibility failure never grants worker mode', async () => {
    mockReadStored.mockResolvedValue('worker');
    mockEligibility.mockRejectedValue(new Error('offline'));
    const { result } = await renderHook(() => usePerspective(), { wrapper });
    await waitFor(() => expect(mockEligibility).toHaveBeenCalled());
    await waitFor(() => expect(result.current.checking).toBe(false));
    expect(result.current.perspective).toBe('customer');
    expect(result.current.canUseWorkerMode).toBe(false);
  });

  test('revalidates on foreground and drops worker mode after suspension', async () => {
    mockReadStored.mockResolvedValue('worker');
    mockEligibility.mockResolvedValueOnce({ isEligible: true, workerId });
    const { result } = await renderHook(() => usePerspective(), { wrapper });
    await waitFor(() => expect(result.current.perspective).toBe('worker'));
    mockEligibility.mockResolvedValueOnce({ isEligible: false, workerId: null });
    await act(async () => { appStateListener?.('active'); });
    await waitFor(() => expect(result.current.perspective).toBe('customer'));
    expect(result.current.canUseWorkerMode).toBe(false);
  });

  test('the switch renders only for approved workers', async () => {
    mockReadStored.mockResolvedValue(null);
    mockEligibility.mockResolvedValue({ isEligible: false, workerId: null });
    const first = await render(<PerspectiveSwitch />, { wrapper });
    await waitFor(() => expect(mockEligibility).toHaveBeenCalled());
    expect(screen.queryByRole('radio', { name: 'Modo trabajador' })).toBeNull();
    await first.unmount();

    mockEligibility.mockResolvedValue({ isEligible: true, workerId });
    await render(<PerspectiveSwitch />, { wrapper });
    const workerOption = await screen.findByRole('radio', { name: 'Modo trabajador' });
    expect(screen.getByRole('radio', { name: 'Modo cliente' }).props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(workerOption);
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Modo trabajador' }).props.accessibilityState).toEqual({ checked: true }));
  });
});
