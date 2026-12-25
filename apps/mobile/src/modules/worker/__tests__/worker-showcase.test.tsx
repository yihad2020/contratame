import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { AvailabilityTodayCard } from '@/modules/worker/components/AvailabilityTodayCard';
import { PortfolioPhotosEditor } from '@/modules/worker/components/PortfolioPhotosEditor';
import { WeeklyScheduleEditor } from '@/modules/worker/components/WeeklyScheduleEditor';
import { nextPortfolioSortOrder, portfolioCaption, validatePortfolioCaption } from '@/modules/worker/portfolio';
import type { WorkerPortfolioItem } from '@/modules/worker/types';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { rpc: (name: string, params?: unknown) => {
    const result = Promise.resolve(mockRpc(name, params));
    return Object.assign(result, { maybeSingle: () => result });
  } },
}));
const mockUpload = jest.fn();
const mockDelete = jest.fn();
jest.mock('@/modules/worker/worker-service', () => ({
  pickAndUploadPortfolioImage: (...args: unknown[]) => mockUpload(...args),
  deletePortfolioItem: (...args: unknown[]) => mockDelete(...args),
}));

const photo = (index: number): WorkerPortfolioItem => ({
  id: `p${index}`, worker_id: 'w', storage_path: `w/p${index}/image.jpg`, title: 'Trabajo realizado', description: null,
  sort_order: index, created_at: '', updated_at: '', preview_url: `https://example.invalid/${index}.jpg`,
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('IMP-071 portfolio photos', () => {
  test('caption is optional and never shows the stored default', () => {
    expect(validatePortfolioCaption('  ')).toEqual({ ok: true, title: 'Trabajo realizado' });
    expect(validatePortfolioCaption('ab').ok).toBe(false);
    expect(validatePortfolioCaption('a'.repeat(81)).ok).toBe(false);
    expect(portfolioCaption('Trabajo realizado')).toBeNull();
    expect(portfolioCaption('Tablero nuevo')).toBe('Tablero nuevo');
  });

  test('a new photo goes last even after deleting one in the middle', () => {
    expect(nextPortfolioSortOrder([])).toBe(0);
    expect(nextPortfolioSortOrder([{ sort_order: 0 }, { sort_order: 3 }])).toBe(4);
  });

  test('uploads with the count visible', async () => {
    mockUpload.mockResolvedValue(true);
    const onSaved = jest.fn().mockResolvedValue(undefined);
    const screen = await render(<PortfolioPhotosEditor onSaved={onSaved} photos={[photo(0)]} workerId="w" />);
    expect(screen.getByLabelText('1 de 4 fotos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir foto de la galería' }));
    expect(mockUpload).toHaveBeenCalledWith({ workerId: 'w', title: 'Trabajo realizado', description: null, sortOrder: 1 });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test('at four photos it only allows deleting, with confirmation', async () => {
    mockDelete.mockResolvedValue(undefined);
    const onSaved = jest.fn().mockResolvedValue(undefined);
    const photos = [0, 1, 2, 3].map(photo);
    const screen = await render(<PortfolioPhotosEditor onSaved={onSaved} photos={photos} workerId="w" />);
    expect(screen.queryByRole('button', { name: 'Elegir foto de la galería' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar foto 2' }));
    expect(mockDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar' }));
    expect(mockDelete).toHaveBeenCalledWith('w', photos[1]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});

describe('IMP-071 availability', () => {
  test('the switch answers for today and can return to the schedule', async () => {
    mockRpc.mockReturnValueOnce({ data: { is_available_today: false, is_manual: false }, error: null });
    const screen = await render(<AvailabilityTodayCard />);
    await waitFor(() => expect(screen.getByText(/Según tu horario semanal/)).toBeTruthy());
    mockRpc.mockReturnValueOnce({ data: { is_available_today: true, is_manual: true }, error: null });
    await fireEvent(screen.getByLabelText('Disponible hoy'), 'valueChange', true);
    expect(mockRpc).toHaveBeenLastCalledWith('set_my_worker_availability_today', { p_available: true });
    expect(screen.getByLabelText('Disponible hoy').props.value).toBe(true);
    mockRpc.mockReturnValueOnce({ data: { is_available_today: false, is_manual: false }, error: null });
    await fireEvent.press(screen.getByRole('button', { name: 'Usar mi horario semanal' }));
    expect(mockRpc).toHaveBeenLastCalledWith('set_my_worker_availability_today', { p_available: null });
    expect(screen.getByLabelText('Disponible hoy').props.value).toBe(false);
  });

  test('a rejected change goes back to the previous state', async () => {
    mockRpc.mockReturnValueOnce({ data: { is_available_today: false, is_manual: false }, error: null });
    const screen = await render(<AvailabilityTodayCard />);
    await waitFor(() => expect(screen.getByLabelText('Disponible hoy')).toBeTruthy());
    mockRpc.mockReturnValueOnce({ data: null, error: { message: 'boom' } });
    await fireEvent(screen.getByLabelText('Disponible hoy'), 'valueChange', true);
    expect(screen.getByLabelText('Disponible hoy').props.value).toBe(false);
    expect(screen.getByText('No se guardó el cambio. Inténtalo nuevamente.')).toBeTruthy();
  });

  test('a load failure is hidden on Inicio and explained in the management screen', async () => {
    mockRpc.mockReturnValue({ data: null, error: { code: 'PGRST202', message: 'missing' } });
    const home = await render(<AvailabilityTodayCard />);
    await act(async () => undefined);
    expect(home.queryByTestId('availability-today')).toBeNull();
    expect(home.queryByText(/No pudimos consultar/)).toBeNull();
    const manage = await render(<AvailabilityTodayCard showLoadFailure />);
    await waitFor(() => expect(manage.getByText(/No pudimos consultar/)).toBeTruthy());
  });

  test('saves the same hours for several days and needs at least one', async () => {
    mockRpc.mockReturnValue({ data: null, error: null });
    const onSaved = jest.fn().mockResolvedValue(undefined);
    const screen = await render(<WeeklyScheduleEditor availability={[]} onSaved={onSaved} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar horario' }));
    expect(screen.getByText('Elige al menos un día.')).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Lunes' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Martes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar horario' }));
    expect(mockRpc).toHaveBeenCalledWith('set_my_worker_schedule', { p_days: [1, 2], p_start_time: '08:00', p_end_time: '18:00' });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});
