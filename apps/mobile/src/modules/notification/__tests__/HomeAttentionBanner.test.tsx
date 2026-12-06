import { fireEvent, render } from '@testing-library/react-native';

import { HomeAttentionBanner, type HomeAttentionBannerProps } from '@/modules/notification/components/HomeAttentionBanner';
import { selectHomeAttention } from '@/modules/notification/notification-attention';
import type { AppNotification } from '@/modules/notification/types';

const base: AppNotification = {
  notification_id: 'a0000000-0000-4000-8000-000000000001',
  notification_type: 'quote_sent',
  title: 'Nueva cotización',
  body: 'Texto almacenado que no debe mostrarse.',
  related_entity_type: 'service_request',
  related_entity_id: 'b0000000-0000-4000-8000-000000000001',
  navigation_target_type: 'service_request',
  navigation_target_id: 'b0000000-0000-4000-8000-000000000001',
  read_at: null,
  created_at: '2026-11-20T12:00:00Z',
};

function props(overrides: Partial<HomeAttentionBannerProps> = {}): HomeAttentionBannerProps {
  return {
    attention: selectHomeAttention([base]),
    loading: false,
    failure: null,
    opening: false,
    onOpen: jest.fn(),
    onRetry: jest.fn(),
    ...overrides,
  };
}

describe('HomeAttentionBanner', () => {
  test('renders one pressable banner with fixed copy and opens the item', async () => {
    const value = props();
    const screen = await render(<HomeAttentionBanner {...value} />);
    expect(screen.getByText('Tienes una cotización pendiente')).toBeTruthy();
    expect(screen.queryByText('Texto almacenado que no debe mostrarse.')).toBeNull();
    expect(screen.queryByText(/pendientes/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /Tienes una cotización pendiente/ }));
    expect(value.onOpen).toHaveBeenCalledTimes(1);
  }, 15000);

  test('shows a truthful count when several items are pending', async () => {
    const second = { ...base, notification_id: 'a0000000-0000-4000-8000-000000000002', notification_type: 'message_received' };
    const third = { ...base, notification_id: 'a0000000-0000-4000-8000-000000000003', notification_type: 'booking_started' };
    const screen = await render(<HomeAttentionBanner {...props({ attention: selectHomeAttention([base, second, third]) })} />);
    expect(screen.getByText('Tienes 3 pendientes')).toBeTruthy();
    expect(screen.getAllByTestId('home-attention-banner')).toHaveLength(1);
  });

  test('renders nothing while loading or when empty', async () => {
    const loading = await render(<HomeAttentionBanner {...props({ attention: null, loading: true })} />);
    expect(loading.toJSON()).toBeNull();
    const empty = await render(<HomeAttentionBanner {...props({ attention: null })} />);
    expect(empty.toJSON()).toBeNull();
  });

  test('shows a non-blocking retry on failure', async () => {
    const value = props({ attention: null, failure: 'error' });
    const screen = await render(<HomeAttentionBanner {...value} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar avisos pendientes' }));
    expect(value.onRetry).toHaveBeenCalledTimes(1);
  });

  test('disables repeated presses while opening', async () => {
    const value = props({ opening: true });
    const screen = await render(<HomeAttentionBanner {...value} />);
    await fireEvent.press(screen.getByTestId('home-attention-banner'));
    expect(value.onOpen).not.toHaveBeenCalled();
  });
});
