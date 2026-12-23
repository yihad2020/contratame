import { openWhatsappChat, whatsappChatUrls, whatsappPhoneDigits } from '@/modules/public-worker/whatsapp-contact';

describe('WhatsApp contact on the public worker profile', () => {
  test('keeps stored international numbers as digits only', () => {
    expect(whatsappPhoneDigits('+59170000000')).toBe('59170000000');
    expect(whatsappPhoneDigits(' +591 700-00000 ')).toBe('59170000000');
    expect(whatsappPhoneDigits('+5491123456789')).toBe('5491123456789');
  });

  test('adds the Bolivian country code to local or prefixed numbers', () => {
    expect(whatsappPhoneDigits('70000000')).toBe('59170000000');
    expect(whatsappPhoneDigits('6000 0000')).toBe('59160000000');
    expect(whatsappPhoneDigits('59170000000')).toBe('59170000000');
    expect(whatsappPhoneDigits('00591 70000000')).toBe('59170000000');
    expect(whatsappPhoneDigits('+591 070000000')).toBe('59170000000');
  });

  test('returns null when there is no usable number', () => {
    expect(whatsappPhoneDigits(null)).toBeNull();
    expect(whatsappPhoneDigits(undefined)).toBeNull();
    expect(whatsappPhoneDigits('')).toBeNull();
    expect(whatsappPhoneDigits('   ')).toBeNull();
    expect(whatsappPhoneDigits('12345')).toBeNull();
    expect(whatsappPhoneDigits('abc')).toBeNull();
    expect(whatsappPhoneDigits('+0123')).toBeNull();
  });

  test('builds the app scheme and universal wa.me links', () => {
    expect(whatsappChatUrls('59170000000')).toEqual({
      app: 'whatsapp://send?phone=59170000000',
      web: 'https://wa.me/59170000000',
    });
  });

  test('falls back to wa.me when the WhatsApp app cannot be opened', async () => {
    const openURL = jest.fn(async (url: string) => {
      if (url.startsWith('whatsapp://')) throw new Error('no app');
    });
    await expect(openWhatsappChat('59170000000', { openURL, canOpenURL: jest.fn() })).resolves.toBe(true);
    expect(openURL).toHaveBeenLastCalledWith('https://wa.me/59170000000');
  });

  test('reports failure when neither link can be opened', async () => {
    const openURL = jest.fn(async () => { throw new Error('blocked'); });
    await expect(openWhatsappChat('59170000000', { openURL, canOpenURL: jest.fn() })).resolves.toBe(false);
  });
});
