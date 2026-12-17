import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { Body, ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { spacing } from '@/constants/theme';
import { classifyAuthFailure } from '@/modules/auth/auth-feedback';
import { updateCurrentPassword } from '@/modules/auth/password-service';
import { validatePassword, type ValidationErrors } from '@/modules/auth/validation';

export default function ChangePasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const checked = validatePassword({ password, passwordConfirmation: confirmation });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      await updateCurrentPassword(checked.value.password);
      setPassword('');
      setConfirmation('');
      setMessage({ tone: 'success', text: 'Tu contraseña se actualizó correctamente.' });
    } catch (cause) {
      const feedback = classifyAuthFailure(cause);
      setMessage({ tone: 'error', text: `${feedback.title}. ${feedback.message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      contentStyle={styles.content}
      header={<MarketplaceHeader back={() => router.back()} title="Cambiar contraseña" subtitle="Protege el acceso a tu cuenta" />}
    >
      <View style={styles.intro}><Body muted>Usa al menos 8 caracteres. Contrátame! nunca guarda tu contraseña en el dispositivo.</Body></View>
      <FormField autoComplete="new-password" error={errors.password} label="Nueva contraseña" onChangeText={(value) => { setPassword(value); setErrors((current) => ({ ...current, password: undefined })); setMessage(null); }} secureTextEntry value={password} />
      <FormField autoComplete="new-password" error={errors.passwordConfirmation} label="Confirmar contraseña" onChangeText={(value) => { setConfirmation(value); setErrors((current) => ({ ...current, passwordConfirmation: undefined })); setMessage(null); }} onSubmitEditing={() => void submit()} returnKeyType="done" secureTextEntry value={confirmation} />
      {message?.tone === 'success' ? <FeedbackMessage>{message.text}</FeedbackMessage> : null}
      {message?.tone === 'error' ? <ErrorMessage>{message.text}</ErrorMessage> : null}
      <AppButton disabled={!password || !confirmation} label="Actualizar contraseña" loading={busy} onPress={() => void submit()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg, paddingTop: spacing.xl }, intro: { marginBottom: spacing.sm } });
