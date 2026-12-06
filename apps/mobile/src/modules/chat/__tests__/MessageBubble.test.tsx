import { render } from '@testing-library/react-native';

import { MessageBubble } from '@/modules/chat/components/MessageBubble';
import type { ChatMessageView } from '@/modules/chat/types';

jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: jest.fn().mockResolvedValue(null),
}));

function message(isMine: boolean): ChatMessageView {
  return {
    message_id: isMine ? 'mine' : 'theirs',
    conversation_id: 'conversation-a',
    sender_profile_id: isMine ? 'profile-me' : 'profile-them',
    message_type: 'text',
    content: isMine ? 'Voy en camino.' : 'Perfecto, te espero.',
    created_at: '2026-11-24T10:30:00-04:00',
    is_mine: isMine,
  };
}

const identity = {
  ownName: 'Yihad Salek',
  ownAvatarPath: null,
  counterpartName: 'Miguel Rojas',
  counterpartAvatarPath: null,
};

describe('MessageBubble', () => {
  test('shows the signed-in user identity beside an outgoing message', async () => {
    const screen = await render(<MessageBubble {...identity} message={message(true)} />);

    expect(screen.getByTestId('message-avatar-mine', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Voy en camino.')).toBeTruthy();
  });

  test('shows the counterpart identity beside an incoming message', async () => {
    const screen = await render(<MessageBubble {...identity} message={message(false)} />);

    expect(screen.getByTestId('message-avatar-theirs', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Perfecto, te espero.')).toBeTruthy();
  });
});
