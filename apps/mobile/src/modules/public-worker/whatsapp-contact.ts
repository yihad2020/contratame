import { Linking, Platform } from 'react-native';

const BOLIVIA_COUNTRY_CODE = '591';
const INTERNATIONAL_PHONE = /^\+[1-9][0-9]{7,14}$/;
const BOLIVIAN_LOCAL_MOBILE = /^[67][0-9]{7}$/;

/**
 * Converts a stored contact phone into the digits-only international form wa.me expects.
 * Stored phones use the MOD-01 international format (+59170000000). Defensively, a bare
 * 8-digit Bolivian mobile (starts with 6 or 7) or a 591-prefixed number gets +591.
 */
export function whatsappPhoneDigits(phone: string | null | undefined): string | null {
  if (typeof phone !== 'string') return null;
  let clean = phone.trim().replace(/[\s().-]/g, '');
  if (!clean) return null;
  if (clean.startsWith('00')) clean = `+${clean.slice(2)}`;
  if (!clean.startsWith('+')) {
    if (BOLIVIAN_LOCAL_MOBILE.test(clean)) clean = `+${BOLIVIA_COUNTRY_CODE}${clean}`;
    else if (clean.startsWith(BOLIVIA_COUNTRY_CODE) && BOLIVIAN_LOCAL_MOBILE.test(clean.slice(3))) clean = `+${clean}`;
    else return null;
  }
  if (!INTERNATIONAL_PHONE.test(clean)) return null;
  const digits = clean.slice(1);
  // Bolivia: drop a trunk 0 if it was typed after the country code (+591 0 7...).
  if (digits.startsWith(`${BOLIVIA_COUNTRY_CODE}0`) && digits.length === 12) {
    return `${BOLIVIA_COUNTRY_CODE}${digits.slice(4)}`;
  }
  return digits;
}

export function whatsappChatUrls(digits: string) {
  return {
    app: `whatsapp://send?phone=${digits}`,
    web: `https://wa.me/${digits}`,
  };
}

export const WHATSAPP_OPEN_FAILED_MESSAGE =
  'No pudimos abrir WhatsApp. Verifica que esté instalado o inténtalo desde tu navegador.';

type LinkingLike = Pick<typeof Linking, 'openURL' | 'canOpenURL'>;

/**
 * Opens the worker's WhatsApp chat. Tries the WhatsApp app scheme first and falls back to
 * https://wa.me (WhatsApp or the browser). Resolves false when neither could be opened.
 */
export async function openWhatsappChat(digits: string, linking: LinkingLike = Linking): Promise<boolean> {
  const urls = whatsappChatUrls(digits);
  if (Platform.OS !== 'web') {
    try {
      await linking.openURL(urls.app);
      return true;
    } catch {
      // WhatsApp not installed or scheme unavailable; fall back to the universal link.
    }
  }
  try {
    await linking.openURL(urls.web);
    return true;
  } catch {
    return false;
  }
}
