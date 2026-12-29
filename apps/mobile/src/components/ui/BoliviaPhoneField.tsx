import type { TextInputProps } from 'react-native';

import { FormField } from '@/components/ui/FormField';
import { BOLIVIA_PHONE_PREFIX, boliviaLocalDigits, boliviaPhoneFromInput, isLegacyPhone } from '@/modules/auth/bolivia-phone';

type BoliviaPhoneFieldProps = Pick<TextInputProps, 'onSubmitEditing' | 'returnKeyType'> & {
  /** Full international value, e.g. +59170000000. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Value already saved on the account, kept visible when it is not a standard Bolivian number. */
  savedValue?: string | null;
};

export function BoliviaPhoneField({ value, onChange, error, savedValue, ...inputProps }: BoliviaPhoneFieldProps) {
  if (savedValue && value === savedValue && isLegacyPhone(savedValue)) {
    return (
      <FormField
        {...inputProps}
        error={error}
        helperText="Número guardado. Si lo cambias, escribe un número de Bolivia."
        keyboardType="phone-pad"
        label="Teléfono (opcional)"
        onChangeText={() => onChange('')}
        value={value}
      />
    );
  }
  return (
    <FormField
      {...inputProps}
      accessibilityHint="Código de Bolivia +591. Escribe solo los 8 dígitos."
      autoComplete="tel"
      error={error}
      helperText="Escribe solo los 8 dígitos de tu número."
      keyboardType="number-pad"
      label="Teléfono (opcional)"
      onChangeText={(input) => onChange(boliviaPhoneFromInput(input))}
      placeholder="70000000"
      prefix={BOLIVIA_PHONE_PREFIX}
      testID="bolivia-phone-input"
      value={boliviaLocalDigits(value)}
    />
  );
}
