import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { Body, ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { passwordChangeFailureMessage } from '@/modules/auth/auth-feedback';
import { changePassword, CurrentPasswordError } from '@/modules/auth/password-service';
import { validatePassword, type ValidationErrors } from '@/modules/auth/validation';

export default function ChangePasswordScreen() {
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [currentError, setCurrentError] = useState<string | undefined>();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    const checked = validatePassword({ password, passwordConfirmation: confirmation });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    if (checked.value.password === current) {
      setErrors({ password: 'La contraseña nueva debe ser diferente de la actual.' });
      return;
    }
    if (!user?.email) {
      setMessage({ tone: 'error', text: 'No encontramos el correo de tu cuenta. Cierra sesión y vuelve a ingresar.' });
      return;
    }
    setErrors({});
    setCurrentError(undefined);
    setMessage(null);
    setBusy(true);
    try {
      await changePassword({ email: user.email, currentPassword: current, newPassword: checked.value.password });
      setCurrent('');
      setPassword('');
      setConfirmation('');
      setMessage({ tone: 'success', text: 'Tu contraseña se actualizó correctamente.' });
    } catch (cause) {
      if (cause instanceof CurrentPasswordError) setCurrentError(cause.message);
      else setMessage({ tone: 'error', text: passwordChangeFailureMessage(cause) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      contentStyle={styles.content}
      header={<MarketplaceHeader back={() => router.back()} title="Cambiar contraseña" subtitle="Protege el acceso a tu cuenta" />}
    >
      <View style={styles.intro}><Body muted>Primero confirma tu contraseña actual. Para la nueva, usa al menos 8 caracteres. Contrátame! nunca guarda tu contraseña en el dispositivo.</Body></View>
      <FormField autoCapitalize="none" autoComplete="current-password" error={currentError} label="Contraseña actual" onChangeText={(value) => { setCurrent(value); setCurrentError(undefined); setMessage(null); }} secureTextEntry value={current} />
      <FormField autoComplete="new-password" error={errors.password} label="Nueva contraseña" onChangeText={(value) => { setPassword(value); setErrors((previous) => ({ ...previous, password: undefined })); setMessage(null); }} secureTextEntry value={password} />
      <FormField autoComplete="new-password" error={errors.passwordConfirmation} label="Confirmar contraseña" onChangeText={(value) => { setConfirmation(value); setErrors((previous) => ({ ...previous, passwordConfirmation: undefined })); setMessage(null); }} onSubmitEditing={() => void submit()} returnKeyType="done" secureTextEntry value={confirmation} />
      {message?.tone === 'success' ? <FeedbackMessage>{message.text}</FeedbackMessage> : null}
      {message?.tone === 'error' ? <ErrorMessage>{message.text}</ErrorMessage> : null}
      <AppButton disabled={!current || !password || !confirmation} label="Actualizar contraseña" loading={busy} onPress={() => void submit()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg, paddingTop: spacing.xl }, intro: { marginBottom: spacing.sm } });
