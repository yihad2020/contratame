import { fireEvent, render } from '@testing-library/react-native';

import { HomeActionBanner, type HomeActionBannerProps } from '@/components/ui/HomeActionBanner';

function setup(overrides: Partial<HomeActionBannerProps> = {}) {
  const props: HomeActionBannerProps = {
    workerTitle: 'Continuar mi perfil profesional',
    workerDescription: 'Retoma tu información y prepárala para revisión.',
    workerLoading: false,
    startingWorker: false,
    workerError: null,
    onExplore: jest.fn(),
    onWorkerPress: jest.fn(),
    ...overrides,
  };
  return { props, screenPromise: render(<HomeActionBanner {...props} />) };
}

describe('HomeActionBanner', () => {
  test('calls each handler from its own button', async () => {
    const { props, screenPromise } = setup();
    const screen = await screenPromise;

    expect(screen.queryByText('CONTRÁTAME!')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Necesito un servicio. Busca por oficio, zona o servicio' }));
    expect(props.onExplore).toHaveBeenCalledTimes(1);
    expect(props.onWorkerPress).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar mi perfil profesional. Retoma tu información y prepárala para revisión.' }));
    expect(props.onWorkerPress).toHaveBeenCalledTimes(1);
    expect(props.onExplore).toHaveBeenCalledTimes(1);
  }, 15000);

  test.each([
    ['loading', { workerLoading: true, workerDescription: 'Cargando tu estado profesional…' }],
    ['starting', { startingWorker: true, workerDescription: 'Preparando tu perfil…' }],
  ] as const)('disables the worker action and marks it busy while %s', async (_state, overrides) => {
    const { props, screenPromise } = setup(overrides);
    const screen = await screenPromise;

    const workerButton = screen.getByRole('button', { name: `Continuar mi perfil profesional. ${overrides.workerDescription}` });
    expect(workerButton.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true, busy: true }));
    expect(screen.getByTestId('home-banner-worker-loading')).toBeTruthy();

    await fireEvent.press(workerButton);
    expect(props.onWorkerPress).not.toHaveBeenCalled();
  }, 15000);

  test('renders long dynamic worker copy without truncation and shows the error', async () => {
    const longTitle = 'Perfil profesional suspendido temporalmente por revisión administrativa';
    const longDescription = 'Tu perfil no está visible y no puede editarse. Cuando el administrador termine la revisión, verás aquí el nuevo estado de tu perfil.';
    const { screenPromise } = setup({
      workerTitle: longTitle,
      workerDescription: longDescription,
      workerError: 'No se pudo consultar tu perfil profesional. Toca la tarjeta para reintentar.',
    });
    const screen = await screenPromise;

    const title = screen.getByText(longTitle);
    const description = screen.getByText(longDescription);
    expect(title.props.numberOfLines).toBeUndefined();
    expect(description.props.numberOfLines).toBeUndefined();
    expect(screen.getByText('No se pudo consultar tu perfil profesional. Toca la tarjeta para reintentar.')).toBeTruthy();
  }, 15000);
});
