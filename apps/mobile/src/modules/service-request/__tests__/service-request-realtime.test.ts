import { supabase } from '@/lib/supabase';
import { isRequestChange, subscribeToRequestChanges } from '@/modules/service-request/service-request-realtime';

jest.mock('@/lib/supabase', () => ({ supabase: { channel: jest.fn(), removeChannel: jest.fn() } }));

const requestId = '83000000-0000-4000-8000-000000000001';
const channel = { on: jest.fn(), subscribe: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  channel.on.mockReturnValue(channel);
  channel.subscribe.mockReturnValue(channel);
  (supabase.channel as jest.Mock).mockReturnValue(channel);
});

describe('IMP-073 live request changes', () => {
  test('matches only this request and booking events', () => {
    expect(isRequestChange({ related_entity_type: 'service_request', related_entity_id: requestId }, requestId)).toBe(true);
    expect(isRequestChange({ related_entity_type: 'booking', related_entity_id: 'x' }, requestId)).toBe(true);
    expect(isRequestChange({ related_entity_type: 'service_request', related_entity_id: 'x' }, requestId)).toBe(false);
    expect(isRequestChange(null, requestId)).toBe(false);
  });

  test('listens to the own notifications and reloads on events and reconnections', () => {
    const onChange = jest.fn();
    const unsubscribe = subscribeToRequestChanges('profile-1', requestId, onChange);
    const [, filter, onEvent] = channel.on.mock.calls[0];
    expect(filter).toEqual({ event: 'INSERT', schema: 'public', table: 'notifications', filter: 'profile_id=eq.profile-1' });

    onEvent({ new: { related_entity_type: 'service_request', related_entity_id: requestId } });
    onEvent({ new: { related_entity_type: 'conversation', related_entity_id: requestId } });
    expect(onChange).toHaveBeenCalledTimes(1);
    channel.subscribe.mock.calls[0][0]('SUBSCRIBED');
    channel.subscribe.mock.calls[0][0]('CLOSED');
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });
});
