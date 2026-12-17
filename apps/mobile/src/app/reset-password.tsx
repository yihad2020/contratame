import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthGlassScreen } from '@/components/brand/AuthGlassScreen';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { Body, ErrorMessage, Title } from '@/components/ui/Typography';
import { spacing } from '@/constants/theme';
import { classifyAuthFailure } from '@/modules/auth/auth-feedback';
import { useAuth } from '@/modules/auth/auth-context';
import { updateCurrentPassword } from '@/modules/auth/password-service';
import { validatePassword, type ValidationErrors } from '@/modules/auth/validation';

export default function ResetPasswordScreen() {
  const { cancelPasswordRecovery, completePasswordRecovery, passwordRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [message, setMessage] = useState<string | null>(null);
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
      await completePasswordRecovery();
      router.replace('/(auth)/sign-in');
    } catch (cause) {
      const feedback = classifyAuthFailure(cause);
      setMessage(`${feedback.title}. ${feedback.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (!passwordRecovery) {
    return (
      <AuthGlassScreen>
        <View style={styles.heading}>
          <Title>Enlace no disponible</Title>
          <Body muted>Abre el enlace más reciente que recibiste por correo. Si venció, solicita uno nuevo.</Body>
        </View>
        <AppButton label="Solicitar otro enlace" onPress={() => router.replace('/(auth)/forgot-password' as never)} />
        <AppButton label="Volver al inicio" onPress={() => router.replace('/(auth)/sign-in')} variant="ghost" />
      </AuthGlassScreen>
    );
  }

  return (
    <AuthGlassScreen longForm>
      <View style={styles.heading}>
        <Title>Crea una contraseña nueva</Title>
        <Body muted>Debe tener al menos 8 caracteres. Al terminar, inicia sesión nuevamente.</Body>
      </View>
      <FormField
        autoComplete="new-password"
        error={errors.password}
        label="Nueva contraseña"
        onChangeText={(value) => { setPassword(value); setErrors((current) => ({ ...current, password: undefined })); }}
        secureTextEntry
        value={password}
      />
      <FormField
        autoComplete="new-password"
        error={errors.passwordConfirmation}
        label="Confirmar contraseña"
        onChangeText={(value) => { setConfirmation(value); setErrors((current) => ({ ...current, passwordConfirmation: undefined })); }}
        onSubmitEditing={() => void submit()}
        returnKeyType="done"
        secureTextEntry
        value={confirmation}
      />
      {message ? <ErrorMessage>{message}</ErrorMessage> : null}
      <AppButton disabled={!password || !confirmation} label="Guardar contraseña" loading={busy} onPress={() => void submit()} />
      <AppButton
        disabled={busy}
        label="Cancelar"
        onPress={() => void cancelPasswordRecovery().then(() => router.replace('/(auth)/sign-in'))}
        variant="ghost"
      />
    </AuthGlassScreen>
  );
}

const styles = StyleSheet.create({ heading: { gap: spacing.sm } });
