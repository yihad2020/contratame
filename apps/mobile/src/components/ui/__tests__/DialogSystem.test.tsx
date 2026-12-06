import { fireEvent, render } from '@testing-library/react-native';

import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { ProcessDialog } from '@/components/ui/ProcessDialog';
import { ProcessStateScreen } from '@/components/ui/ProcessStateScreen';
import { StatusBottomSheet } from '@/components/ui/StatusBottomSheet';
import { StepProgress } from '@/components/ui/StepProgress';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

jest.setTimeout(30000);

describe('IMP-046 dialog and state system', () => {
  test('ConfirmationDialog: primary confirms, secondary and close cancel', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const screen = await render(
      <ConfirmationDialog cancelLabel="Seguir editando" confirmLabel="Descartar" message="Se perderán los cambios." onCancel={onCancel} onConfirm={onConfirm} title="¿Descartar cambios?" tone="danger" visible />,
    );
    expect(screen.getByText('¿Descartar cambios?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Descartar'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Seguir editando'));
    await fireEvent.press(screen.getByLabelText('Cerrar'));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  test('ConfirmationDialog: while busy it cannot be dismissed', async () => {
    const onCancel = jest.fn();
    const screen = await render(
      <ConfirmationDialog busy cancelLabel="Seguir aquí" confirmLabel="Guardar y salir" message="Guardaremos tu borrador." onCancel={onCancel} onConfirm={jest.fn()} title="Guardar y salir" visible />,
    );
    await fireEvent.press(screen.getByLabelText('Cerrar'));
    await fireEvent.press(screen.getByText('Seguir aquí'));
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('ConfirmationDialog renders nothing when hidden', async () => {
    const screen = await render(<ConfirmationDialog cancelLabel="No" confirmLabel="Sí" message="m" onCancel={jest.fn()} onConfirm={jest.fn()} title="Oculto" visible={false} />);
    expect(screen.queryByText('Oculto')).toBeNull();
  });

  test('StatusBottomSheet closes with «Entendido»', async () => {
    const onClose = jest.fn();
    const screen = await render(<StatusBottomSheet message="Te avisaremos." onClose={onClose} title="Perfil enviado a revisión" visible />);
    await fireEvent.press(screen.getByText('Entendido'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('InlineFeedbackBanner lists invalid fields and offers «Reintentar»', async () => {
    const retry = jest.fn();
    const screen = await render(
      <InlineFeedbackBanner action={{ label: 'Reintentar', onPress: retry }} items={['Nombre: obligatorio', 'Correo: inválido']} testID="banner" title="Revisa los campos marcados" tone="danger" />,
    );
    expect(screen.getByTestId('banner').props.accessibilityRole).toBe('alert');
    expect(screen.getByText('•  Nombre: obligatorio')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('neutral banners are not announced as alerts', async () => {
    const screen = await render(<InlineFeedbackBanner testID="banner" title="La verificación es gratuita" tone="success" />);
    expect(screen.getByTestId('banner').props.accessibilityRole).toBeUndefined();
  });

  test('StepProgress reports the real position without percentages', async () => {
    const screen = await render(<StepProgress current={2} stepTitle="Información personal" total={4} variant="dots" />);
    const progress = screen.getByTestId('step-progress');
    expect(progress.props.accessibilityLabel).toBe('Paso 2 de 4: Información personal');
    expect(progress.props.accessibilityValue).toEqual({ min: 1, max: 4, now: 2 });
    expect(screen.getByText('Paso 2 de 4')).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  test('ProcessStateScreen only exists while the operation runs', async () => {
    const screen = await render(<ProcessStateScreen title="Enviando tu perfil" visible />);
    expect(screen.getByText('Enviando tu perfil')).toBeTruthy();
    await screen.rerender(<ProcessStateScreen title="Enviando tu perfil" visible={false} />);
    expect(screen.queryByText('Enviando tu perfil')).toBeNull();
  });

  test('ProcessDialog shows a non-dismissable progress state only while visible', async () => {
    const screen = await render(<ProcessDialog message="No cierres la app." title="Guardando tu borrador" visible />);
    expect(screen.getByText('Guardando tu borrador')).toBeTruthy();
    expect(screen.queryByLabelText('Cerrar')).toBeNull();
    await screen.rerender(<ProcessDialog title="Guardando tu borrador" visible={false} />);
    expect(screen.queryByText('Guardando tu borrador')).toBeNull();
  });
});
