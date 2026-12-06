import AsyncStorage from '@react-native-async-storage/async-storage';

import { savePendingAvatar, takePendingAvatar } from '@/modules/avatar/pending-avatar';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const prepared = { uri: 'file:///cache/avatar.jpg', width: 512, height: 512 };

beforeEach(async () => { await AsyncStorage.clear(); });

describe('pending sign-up avatar (RF-154)', () => {
  test('is released only to the same email and only once', async () => {
    await savePendingAvatar(' Ana@Example.com ', prepared);
    await expect(takePendingAvatar('otra@example.com')).resolves.toBeNull();
    await expect(takePendingAvatar('ana@example.com')).resolves.toEqual(prepared);
    await expect(takePendingAvatar('ana@example.com')).resolves.toBeNull();
  });

  test('expired or corrupt entries are discarded', async () => {
    await AsyncStorage.setItem('contratame.pendingAvatar', '{not json');
    await expect(takePendingAvatar('ana@example.com')).resolves.toBeNull();
    await AsyncStorage.setItem('contratame.pendingAvatar', JSON.stringify({ email: 'ana@example.com', uri: 'file:///x.jpg', savedAt: Date.now() - 8 * 24 * 3600 * 1000 }));
    await expect(takePendingAvatar('ana@example.com')).resolves.toBeNull();
    await expect(AsyncStorage.getItem('contratame.pendingAvatar')).resolves.toBeNull();
  });
});
