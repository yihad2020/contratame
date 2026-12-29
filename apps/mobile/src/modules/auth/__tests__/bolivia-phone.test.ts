import { BOLIVIA_PHONE_ERROR, boliviaLocalDigits, boliviaPhoneError, boliviaPhoneFromInput, isLegacyPhone } from '@/modules/auth/bolivia-phone';

describe('Bolivian phone input', () => {
  test('builds the international value from local, pasted or autofilled digits', () => {
    expect(boliviaPhoneFromInput('70000000')).toBe('+59170000000');
    expect(boliviaPhoneFromInput('+591 700-00000')).toBe('+59170000000');
    expect(boliviaPhoneFromInput('0059170000000')).toBe('+59170000000');
    expect(boliviaPhoneFromInput('700000001')).toBe('+59170000000');
    expect(boliviaPhoneFromInput('abc')).toBe('');
  });

  test('shows saved values without the prefix', () => {
    expect(boliviaLocalDigits('+59170000000')).toBe('70000000');
    expect(isLegacyPhone('+59170000000')).toBe(false);
    expect(isLegacyPhone('+5491122334455')).toBe(true);
  });

  test('accepts an empty value or 8 valid digits', () => {
    expect(boliviaPhoneError('')).toBeUndefined();
    expect(boliviaPhoneError('+59160000000')).toBeUndefined();
    expect(boliviaPhoneError('+5917000')).toBe(BOLIVIA_PHONE_ERROR);
    expect(boliviaPhoneError('+59110000000')).toBe(BOLIVIA_PHONE_ERROR);
  });
});
