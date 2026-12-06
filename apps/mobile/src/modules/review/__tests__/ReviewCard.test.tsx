import { render } from '@testing-library/react-native';

import { ReviewCard } from '@/modules/review/components/ReviewCard';

jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: jest.fn(async () => 'https://signed.example.invalid/avatar.jpg'),
}));

describe('ReviewCard (IMP-027)', () => {
  test('shows the database-computed public name or the anonymous label', async () => {
    const named = await render(<ReviewCard review={{ review_id: 'a', rating: 5, comment: 'Bien', is_anonymous: false, reviewer_display_name: 'Carla V.', reviewer_avatar_path: 'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg', created_at: '2026-10-01T12:00:00Z' }} />);
    expect(named.getByText('Carla V.', { includeHiddenElements: true })).toBeTruthy();
    expect(named.getByTestId('review-avatar', { includeHiddenElements: true })).toBeTruthy();
    const anonymous = await render(<ReviewCard review={{ review_id: 'b', rating: 3, comment: null, is_anonymous: true, reviewer_display_name: 'Usuario anónimo', reviewer_avatar_path: null, created_at: '2026-10-01T12:00:00Z' }} />);
    expect(anonymous.getByText('Usuario anónimo', { includeHiddenElements: true })).toBeTruthy();
    expect(anonymous.getByText('Sin comentario.', { includeHiddenElements: true })).toBeTruthy();
    expect(anonymous.queryByTestId('review-avatar', { includeHiddenElements: true })).toBeNull();
  });

  test('tells the author how their own review was published', async () => {
    const own = await render(<ReviewCard variant="own" review={{ review_id: 'c', booking_id: 'd', rating: 4, comment: 'Ok', is_anonymous: true, created_at: '2026-10-01T12:00:00Z' }} />);
    expect(own.getByText('Publicada como «Usuario anónimo»', { includeHiddenElements: true })).toBeTruthy();
    const participant = await render(<ReviewCard variant="participant" review={{ review_id: 'c', booking_id: 'd', rating: 4, comment: 'Ok', is_anonymous: false, created_at: '2026-10-01T12:00:00Z' }} />);
    expect(participant.queryByText(/Publicada/)).toBeNull();
  });
});
