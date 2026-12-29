import { normalizePhone } from '@/modules/auth/validation';

/**
 * The app only serves Bolivia: the +591 prefix is fixed and people type the 8 local digits.
 * The stored value keeps the MOD-01 international format (+59170000000).
 */
export const BOLIVIA_PHONE_PREFIX = '+591';
export const BOLIVIA_PHONE_LENGTH = 8;
export const BOLIVIA_PHONE_ERROR = 'Ingresa los 8 dígitos de tu número, por ejemplo 70000000.';

/** Mobile numbers start with 6 or 7; landlines with 2, 3 or 4. */
const BOLIVIA_PHONE = /^\+591[2-467][0-9]{7}$/;

/** A saved number that the fixed-prefix field cannot represent (another country or an older format). */
export function isLegacyPhone(phone: string | null | undefined): boolean {
  const value = normalizePhone(phone ?? '');
  return Boolean(value) && !/^\+591[0-9]{8}$/.test(value as string);
}

export function boliviaLocalDigits(phone: string): string {
  const value = normalizePhone(phone) ?? '';
  const digits = value.replace(/\D/g, '');
  return value.startsWith(BOLIVIA_PHONE_PREFIX) ? digits.slice(3) : digits;
}

/** Converts typed, pasted or autofilled input into the stored international value. */
export function boliviaPhoneFromInput(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length > BOLIVIA_PHONE_LENGTH) {
    if (digits.startsWith('00591')) digits = digits.slice(5);
    else if (digits.startsWith('591')) digits = digits.slice(3);
    if (digits.length === BOLIVIA_PHONE_LENGTH + 1 && digits.startsWith('0')) digits = digits.slice(1);
  }
  digits = digits.slice(0, BOLIVIA_PHONE_LENGTH);
  return digits ? BOLIVIA_PHONE_PREFIX + digits : '';
}

export function boliviaPhoneError(phone: string): string | undefined {
  const value = normalizePhone(phone);
  return value && !BOLIVIA_PHONE.test(value) ? BOLIVIA_PHONE_ERROR : undefined;
}
