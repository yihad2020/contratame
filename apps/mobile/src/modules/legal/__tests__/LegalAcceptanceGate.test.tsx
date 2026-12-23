import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { LegalAcceptanceGate } from '@/modules/legal/components/LegalAcceptanceGate';

jest.setTimeout(30000);

const mockGetStatus = jest.fn();
const mockAccept = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({ router: { push: (...args: unknown[]) => mockPush(...args) } }));
jest.mock('@/modules/legal/legal-service', () => ({
  getMyLegalAcceptanceStatus: (...args: unknown[]) => mockGetStatus(...args),
  acceptCurrentLegalDocuments: (...args: unknown[]) => mockAccept(...args),
  needsLegalAcceptance: (status: { terms: { accepted: boolean }; privacy: { accepted: boolean } }) => !status.terms.accepted || !status.privacy.accepted,
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ header, children }: { header?: unknown; children?: unknown }) => <View>{header as never}{children as never}</View> };
});

const status = (accepted: boolean) => ({ terms: { accepted }, privacy: { accepted } });

beforeEach(() => jest.clearAllMocks());

describe('LegalAcceptanceGate (RF-184)', () => {
  test('renders the protected app when current versions were accepted', async () => {
    mockGetStatus.mockResolvedValue(status(true));
    const screen = await render(<LegalAcceptanceGate><Text>Inicio privado</Text></LegalAcceptanceGate>);
    expect(await screen.findByText('Inicio privado')).toBeTruthy();
  });

  test('requires acceptance and records it before rendering protected content', async () => {
    mockGetStatus.mockResolvedValue(status(false));
    mockAccept.mockResolvedValue(status(true));
    const screen = await render(<LegalAcceptanceGate><Text>Inicio privado</Text></LegalAcceptanceGate>);
    expect(await screen.findByText('Revisa las nuevas condiciones')).toBeTruthy();
    expect(screen.queryByText('Inicio privado')).toBeNull();
    await fireEvent.press(screen.getByText('Aceptar y continuar'));
    expect(await screen.findByText('Inicio privado')).toBeTruthy();
    expect(mockAccept).toHaveBeenCalledTimes(1);
  });

  test('keeps a failed status check blocked and offers retry', async () => {
    mockGetStatus.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(status(true));
    const screen = await render(<LegalAcceptanceGate><Text>Inicio privado</Text></LegalAcceptanceGate>);
    expect(await screen.findByText('No pudimos consultar las condiciones')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(await screen.findByText('Inicio privado')).toBeTruthy();
  });
});
