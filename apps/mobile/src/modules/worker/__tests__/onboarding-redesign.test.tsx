import { act, fireEvent, render, within } from '@testing-library/react-native';

import { OnboardingScaffold } from '@/modules/worker/components/OnboardingScaffold';
import { reviewTimelineSteps } from '@/modules/worker/components/ReviewTimeline';
import { ProfessionalStep } from '@/modules/worker/screens/ProfessionalStep';
import { ReviewStep } from '@/modules/worker/screens/ReviewStep';
import { WorkerStatusScreen } from '@/modules/worker/screens/WorkerStatusScreen';
import type { WorkerApprovalStatus, WorkerDraft } from '@/modules/worker/types';

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { replace: (...args: unknown[]) => mockReplace(...args), push: (...args: unknown[]) => mockPush(...args) },
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ header, children }: { header?: unknown; children?: unknown }) => <View>{header as never}{children as never}</View> };
});

const mockSaveProfile = jest.fn();
const mockSubmit = jest.fn();
const mockGetOwn = jest.fn();
jest.mock('@/modules/worker/worker-service', () => ({
  saveProfessionalProfile: (...args: unknown[]) => mockSaveProfile(...args),
  submitWorkerProfileForApproval: (...args: unknown[]) => mockSubmit(...args),
  getOwnWorkerProfile: (...args: unknown[]) => mockGetOwn(...args),
}));

const mockReload = jest.fn();
let mockDraft: WorkerDraft | null = null;
jest.mock('@/modules/worker/onboarding-context', () => ({
  useWorkerOnboarding: () => ({ draft: mockDraft, loading: false, error: null, reload: mockReload }),
}));

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

jest.setTimeout(30000);

const CATEGORY = { id: 'c1', name: 'Electricidad', slug: 'electricidad', icon_key: null, active: true, sort_order: 1 };
const NOW = '2026-11-27T10:00:00.000Z';

function makeDraft(status: WorkerApprovalStatus, complete = true): WorkerDraft {
  return {
    worker: {
      id: 'w1', profile_id: 'p1', approval_status: status, created_at: NOW, updated_at: NOW,
      bio: complete ? 'Instalaciones eléctricas domiciliarias con materiales certificados y trabajo ordenado.' : null,
      years_experience: complete ? 8 : null,
    },
    latestRejectionReason: status === 'rejected' ? 'Describe mejor el servicio de instalación.' : null,
    categories: [CATEGORY],
    services: complete ? [{ id: 's1', worker_id: 'w1', category_id: 'c1', title: 'Instalación de tomacorrientes', description: 'Instalo y reviso tomacorrientes en tu casa.', pricing_type: 'quote', price_bob: null, active: true, created_at: NOW, updated_at: NOW }] : [],
    location: complete ? { worker_id: 'w1', private_location: null, public_location: null, public_area_label: 'Equipetrol', city: 'Santa Cruz de la Sierra', department: 'Santa Cruz', country_code: 'BO', service_radius_m: 10000, updated_at: NOW, latitude: -17.77, longitude: -63.19 } : null,
    availability: complete ? [{ id: 'a1', worker_id: 'w1', day_of_week: 1, start_time: '08:00:00', end_time: '12:00:00', active: true, created_at: NOW, updated_at: NOW }] : [],
    portfolio: [],
  };
}

beforeAll(() => { jest.spyOn(console, 'warn').mockImplementation(() => undefined); });
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockDraft = makeDraft('draft');
  mockReload.mockResolvedValue(undefined);
});

const visibleForbidden = /profesional|premium|suscripci|garantiza|certificaci[oó]n pagada|\bpago/i;

describe('IMP-046 OnboardingScaffold', () => {
  test('header «Perfil laboral · Paso X de 6» without percentages', async () => {
    const screen = await render(<OnboardingScaffold description="Para qué." onNext={jest.fn()} step={3} title="Zona de trabajo"><></></OnboardingScaffold>);
    expect(screen.getByText('Perfil laboral · Paso 3 de 6')).toBeTruthy();
    expect(screen.getByTestId('step-progress').props.accessibilityValue).toEqual({ min: 1, max: 6, now: 3 });
    expect(screen.queryByText(/%/)).toBeNull();
  });

  test('«Guardar y salir» leaves only after the draft was really saved', async () => {
    const onSaveAndExit = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const screen = await render(<OnboardingScaffold description="d" onNext={jest.fn()} onSaveAndExit={onSaveAndExit} step={1} title="Información laboral"><></></OnboardingScaffold>);
    await fireEvent.press(screen.getByText('Guardar y salir'));
    expect(screen.getByTestId('save-and-exit-dialog')).toBeTruthy();
    let buttons = screen.getAllByText('Guardar y salir');
    await fireEvent.press(buttons[buttons.length - 1]);
    expect(onSaveAndExit).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Guardar y salir'));
    buttons = screen.getAllByText('Guardar y salir');
    await fireEvent.press(buttons[buttons.length - 1]);
    expect(mockReplace).toHaveBeenCalledWith('/(app)/home');
  });

  test('unsaved input asks «¿Descartar cambios?» before going back', async () => {
    const screen = await render(<OnboardingScaffold description="d" dirty onNext={jest.fn()} step={2} title="Servicios y precios"><></></OnboardingScaffold>);
    await fireEvent.press(screen.getByLabelText('Volver'));
    expect(screen.getByText('¿Descartar cambios?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Seguir editando'));
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Volver'));
    await fireEvent.press(screen.getByText('Descartar'));
    expect(mockPush).toHaveBeenCalledWith('/(app)/worker-onboarding/step/1');
  });

  test('without unsaved input, back navigates directly', async () => {
    const screen = await render(<OnboardingScaffold description="d" onNext={jest.fn()} step={2} title="Servicios y precios"><></></OnboardingScaffold>);
    await fireEvent.press(screen.getByLabelText('Volver'));
    expect(mockPush).toHaveBeenCalledWith('/(app)/worker-onboarding/step/1');
  });
});

describe('IMP-046 ProfessionalStep', () => {
  test('invalid fields produce a summary and inline errors; nothing is saved', async () => {
    mockDraft = makeDraft('draft', false);
    const screen = await render(<ProfessionalStep />);
    expect(screen.getByText('Información laboral')).toBeTruthy();
    await fireEvent.press(screen.getByText('Guardar y continuar'));
    expect(screen.getByText('Revisa los campos marcados')).toBeTruthy();
    expect(screen.getByText('•  Biografía laboral: Escribe entre 40 y 600 caracteres.')).toBeTruthy();
    expect(screen.getByText('Escribe entre 40 y 600 caracteres.')).toBeTruthy();
    expect(mockSaveProfile).not.toHaveBeenCalled();
  });

  test('connection error offers «Reintentar» and then continues', async () => {
    mockSaveProfile.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce(undefined);
    const screen = await render(<ProfessionalStep />);
    await fireEvent.press(screen.getByText('Guardar y continuar'));
    expect(await screen.findByText('No pudimos conectar')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(mockSaveProfile).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenCalledWith('/(app)/worker-onboarding/step/2');
  });
});

describe('IMP-046 ReviewStep', () => {
  test('missing sections are listed and submission is blocked', async () => {
    mockDraft = makeDraft('draft', false);
    const screen = await render(<ReviewStep />);
    expect(screen.getByText('Revisa antes de enviar')).toBeTruthy();
    expect(screen.getByText('Faltan 4 secciones obligatorias')).toBeTruthy();
    await fireEvent.press(screen.getByText('Enviar a revisión'));
    expect(screen.queryByTestId('submit-confirmation-dialog')).toBeNull();
    expect(mockSubmit).not.toHaveBeenCalled();
  });

  test('sections offer «Editar» and the free verification note is shown', async () => {
    const screen = await render(<ReviewStep />);
    expect(screen.getByText('La verificación es gratuita')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Editar Zona de trabajo'));
    expect(mockPush).toHaveBeenCalledWith('/(app)/worker-onboarding/step/3');
    expect(screen.queryByText(visibleForbidden)).toBeNull();
  });

  test('confirmation dialog: «Seguir revisando» cancels, confirming submits once', async () => {
    let resolve: () => void = () => undefined;
    mockSubmit.mockReturnValue(new Promise<void>((done) => { resolve = done; }));
    const screen = await render(<ReviewStep />);
    await fireEvent.press(screen.getByText('Enviar a revisión'));
    expect(screen.getByText('¿Enviar a revisión?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Seguir revisando'));
    expect(mockSubmit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Enviar a revisión'));
    await fireEvent.press(within(screen.getByTestId('submit-confirmation-dialog')).getByText('Enviar a revisión'));
    expect(mockSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Enviando tu perfil')).toBeTruthy();
    await act(async () => { resolve(); });
    expect(mockReplace).toHaveBeenCalledWith('/(app)/worker-onboarding/status?sent=1');
    expect(screen.queryByText('Enviando tu perfil')).toBeNull();
  });
});

describe('IMP-046 WorkerStatusScreen states', () => {
  test('pending_approval: «Perfil enviado», administrative review timeline and free verification', async () => {
    mockDraft = makeDraft('pending_approval');
    const screen = await render(<WorkerStatusScreen />);
    expect(screen.getByText('Perfil enviado')).toBeTruthy();
    expect(screen.getByText('Revisión administrativa')).toBeTruthy();
    expect(screen.getByText('Enviado')).toBeTruthy();
    expect(screen.getByText('En revisión')).toBeTruthy();
    expect(screen.getByText('Decisión')).toBeTruthy();
    expect(screen.getByText('La verificación es gratuita')).toBeTruthy();
    expect(screen.queryByText('Continuar mi perfil')).toBeNull();
    expect(screen.queryByTestId('submitted-sheet')).toBeNull();
    expect(screen.queryByText(visibleForbidden)).toBeNull();
  });

  test('right after sending, a bottom sheet confirms and closes with «Entendido»', async () => {
    mockDraft = makeDraft('pending_approval');
    mockParams = { sent: '1' };
    const screen = await render(<WorkerStatusScreen />);
    expect(screen.getByText('Perfil enviado a revisión')).toBeTruthy();
    await fireEvent.press(screen.getByText('Entendido'));
    expect(screen.queryByText('Perfil enviado a revisión')).toBeNull();
  });

  test('approved: «Trabajador verificado» and public visibility', async () => {
    mockDraft = makeDraft('approved');
    const screen = await render(<WorkerStatusScreen />);
    expect(screen.getAllByText('Trabajador verificado').length).toBeGreaterThan(0);
    expect(screen.getByText(/ya puede aparecer públicamente/)).toBeTruthy();
    expect(screen.queryByText(visibleForbidden)).toBeNull();
  });

  test('rejected: real reason, «Corregir y reenviar» keeps the same draft', async () => {
    mockDraft = makeDraft('rejected');
    const screen = await render(<WorkerStatusScreen />);
    expect(screen.getByText('Describe mejor el servicio de instalación.')).toBeTruthy();
    expect(screen.getByText('Requiere correcciones')).toBeTruthy();
    expect(screen.getByText('Instalación de tomacorrientes · Cotización')).toBeTruthy();
    await fireEvent.press(screen.getByText('Corregir y reenviar'));
    expect(mockReplace).toHaveBeenCalledWith('/(app)/worker-onboarding/step/1');
  });

  test('draft: continue the saved draft', async () => {
    const screen = await render(<WorkerStatusScreen />);
    expect(screen.getByText('Borrador')).toBeTruthy();
    expect(screen.getByText('Continuar mi perfil')).toBeTruthy();
    expect(screen.queryByTestId('review-timeline')).toBeNull();
  });

  test('timeline never marks a decision before the backend does', () => {
    expect(reviewTimelineSteps('pending_approval').map((step) => step.state)).toEqual(['done', 'current', 'upcoming']);
    expect(reviewTimelineSteps('approved').map((step) => step.state)).toEqual(['done', 'done', 'done']);
    expect(reviewTimelineSteps('rejected').map((step) => step.state)).toEqual(['done', 'done', 'attention']);
  });
});
