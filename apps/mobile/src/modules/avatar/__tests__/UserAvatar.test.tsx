import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { UserAvatar } from '@/modules/avatar/components/UserAvatar';

const mockSigned = jest.fn();
jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: (path: string) => mockSigned(path),
}));

const PATH = 'e9000000-0000-4000-8000-000000000001/a1000000-0000-4000-8000-000000000003.jpg';

beforeEach(() => jest.clearAllMocks());

describe('UserAvatar (RF-156)', () => {
  test('shows initials when there is no photo', async () => {
    await render(<UserAvatar name="Carla Vargas" testID="avatar" />);
    expect(screen.getByText('CV', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
    expect(mockSigned).not.toHaveBeenCalled();
  });

  test('renders the signed image and falls back to initials when it fails to load', async () => {
    mockSigned.mockResolvedValue('https://signed.example.invalid/a.jpg');
    await render(<UserAvatar name="Carla Vargas" path={PATH} testID="avatar" />);
    const image = await screen.findByTestId('avatar-image', { includeHiddenElements: true });
    expect(image.props.source).toEqual({ uri: 'https://signed.example.invalid/a.jpg' });
    await fireEvent(image, 'error');
    await waitFor(() => expect(screen.getByText('CV', { includeHiddenElements: true })).toBeTruthy());
  });

  test('keeps initials when Storage denies the signed URL', async () => {
    mockSigned.mockResolvedValue(null);
    await render(<UserAvatar name="Miguel Rojas" path={PATH} testID="avatar" />);
    await waitFor(() => expect(mockSigned).toHaveBeenCalledWith(PATH));
    expect(screen.getByText('MR', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
  });

  test('a local preview needs no signed URL', async () => {
    await render(<UserAvatar name="Ana" previewUri="file:///cache/a.jpg" testID="avatar" />);
    expect(screen.getByTestId('avatar-image', { includeHiddenElements: true }).props.source).toEqual({ uri: 'file:///cache/a.jpg' });
    expect(mockSigned).not.toHaveBeenCalled();
  });
});
