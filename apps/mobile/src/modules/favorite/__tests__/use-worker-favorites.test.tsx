import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { useWorkerFavorites } from '@/modules/favorite/use-worker-favorites';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
const mockList = jest.fn();
const mockAdd = jest.fn();
const mockRemove = jest.fn();
jest.mock('@/modules/favorite/favorite-service', () => ({
  listFavoriteWorkerIds: (...args: unknown[]) => mockList(...args),
  addWorkerFavorite: (...args: unknown[]) => mockAdd(...args),
  removeWorkerFavorite: (...args: unknown[]) => mockRemove(...args),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => { resolve = onResolve; reject = onReject; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('IMP-071 useWorkerFavorites', () => {
  test('the heart changes before the server answers and repeated taps are ignored', async () => {
    mockList.mockResolvedValue(new Set(['b']));
    const pending = deferred<unknown>();
    mockAdd.mockReturnValue(pending.promise);
    const { result } = await renderHook(() => useWorkerFavorites(['a', 'b']));
    await waitFor(() => expect(result.current.states.get('b')).toBe(true));
    expect(result.current.states.get('a')).toBe(false);
    await act(async () => { void result.current.toggle('a', false); void result.current.toggle('a', false); });
    expect(result.current.states.get('a')).toBe(true);
    expect(mockAdd).toHaveBeenCalledTimes(1);
    await act(async () => { pending.resolve({}); });
    expect(result.current.states.get('a')).toBe(true);
  });

  test('goes back and explains it when the server rejects the change', async () => {
    mockList.mockResolvedValue(new Set(['a']));
    mockRemove.mockRejectedValue({ message: 'Network request failed' });
    const { result } = await renderHook(() => useWorkerFavorites(['a']));
    await waitFor(() => expect(result.current.states.get('a')).toBe(true));
    await act(async () => { await result.current.toggle('a', true); });
    expect(result.current.states.get('a')).toBe(true);
    expect(Alert.alert).toHaveBeenCalledWith('No pudimos actualizar tus favoritos', expect.stringContaining('conexión'));
  });

  test('a list requested before the tap does not undo it', async () => {
    const list = deferred<Set<string>>();
    mockList.mockReturnValue(list.promise);
    mockAdd.mockResolvedValue({});
    const { result } = await renderHook(() => useWorkerFavorites(['a', 'b']));
    await act(async () => { await result.current.toggle('a', false); });
    await act(async () => { list.resolve(new Set()); });
    expect(result.current.states.get('a')).toBe(true);
    expect(result.current.states.get('b')).toBe(false);
  });

  test('stays unknown when the state cannot be loaded', async () => {
    mockList.mockRejectedValue({ code: 'PGRST202' });
    const { result } = await renderHook(() => useWorkerFavorites(['a', 'b']));
    await act(async () => undefined);
    expect(result.current.states.get('a')).toBeUndefined();
  });
});
