import { render } from '@testing-library/react-native';

import { LegalDocumentScreen } from '@/modules/legal/screens/LegalDocumentScreen';

jest.mock('expo-router', () => ({ router: { canGoBack: () => false, back: jest.fn(), replace: jest.fn() } }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ header, children }: { header?: unknown; children?: unknown }) => <View>{header as never}{children as never}</View> };
});

describe('LegalDocumentScreen (RF-165..RF-166)', () => {
  test.each(['terms', 'privacy'] as const)('%s renders the current document with version and effective date', async (kind) => {
    const screen = await render(<LegalDocumentScreen kind={kind} />);
    expect(screen.queryByTestId('legal-draft-banner')).toBeNull();
    expect(screen.getByText(/Vigente · Versión 2026-12-19 · Vigencia: 2026-12-19/)).toBeTruthy();
  });
});
