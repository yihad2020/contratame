import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AuthGlassScreen } from '@/components/brand/AuthGlassScreen';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { Body, ErrorMessage, FeedbackMessage, Title } from '@/components/ui/Typography';
import { colors, spacing, typography } from '@/constants/theme';
import { classifyAuthFailure } from '@/modules/auth/auth-feedback';
import { requestPasswordRecovery } from '@/modules/auth/password-service';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const normalizedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError('Ingresa un correo válido.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestPasswordRecovery(normalizedEmail);
      setSent(true);
    } catch (cause) {
      const feedback = classifyAuthFailure(cause);
      setError(`${feedback.title}. ${feedback.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGlassScreen longForm>
      <View style={styles.heading}>
        <Title>Recupera tu acceso</Title>
        <Body muted>Te enviaremos un enlace seguro para crear una contraseña nueva.</Body>
      </View>
      {sent ? (
        <>
          <FeedbackMessage tone="info">
            Si existe una cuenta asociada a {email.trim()}, recibirás un correo con los siguientes pasos.
          </FeedbackMessage>
          <Body muted>Revisa también las carpetas de correo no deseado o promociones.</Body>
          {error ? <ErrorMessage>{error}</ErrorMessage> : null}
          <AppButton label="Enviar nuevamente" loading={busy} onPress={() => void submit()} variant="secondary" />
        </>
      ) : (
        <>
          <FormField
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            label="Correo electrónico"
            onChangeText={(value) => { setEmail(value); setError(null); }}
            onSubmitEditing={() => void submit()}
            returnKeyType="send"
            value={email}
          />
          {error ? <ErrorMessage>{error}</ErrorMessage> : null}
          <AppButton disabled={!email.trim()} label="Enviar enlace" loading={busy} onPress={() => void submit()} />
        </>
      )}
      <Text style={styles.back}><Link href="/(auth)/sign-in" style={styles.link}>Volver a iniciar sesión</Link></Text>
    </AuthGlassScreen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  back: { textAlign: 'center', ...typography.body },
  link: { color: colors.primary, fontWeight: '700' },
});
