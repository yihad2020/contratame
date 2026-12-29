import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AuthGlassScreen } from '@/components/brand/AuthGlassScreen';
import { WelcomeBearHeader } from '@/components/brand/WelcomeBearHeader';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { Body, ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { signInFailureMessage } from '@/modules/auth/auth-feedback';
import { LegalLinks } from '@/modules/legal/components/LegalLinks';

export default function SignInScreen() {
  const {
    biometricAvailable, biometricEnabled: savedBiometricEnabled, biometricLabel, clearSessionNotice, confirmBiometricSetup,
    rememberedEmail, rememberAccess: savedRememberAccess, sessionNotice, signIn,
  } = useAuth();
  const [email, setEmail] = useState(rememberedEmail ?? '');
  const [password, setPassword] = useState('');
  const [rememberAccess, setRememberAccess] = useState(savedRememberAccess);
  // IMP-031: keep the saved biometric preference after "Usar correo y contraseña".
  const [enableBiometrics, setEnableBiometrics] = useState(savedBiometricEnabled && biometricAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (enableBiometrics && !savedBiometricEnabled) {
        const confirmed = await confirmBiometricSetup();
        if (!confirmed) {
          setError(`No se activó ${biometricLabel.toLocaleLowerCase('es-BO')}. Confirma tu identidad o desmarca la opción.`);
          return;
        }
      }
      await signIn(email, password, { rememberAccess, enableBiometrics });
    } catch (cause) {
      setError(signInFailureMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  // IMP-033: no separate logo pill; the waving bear greets the user inside the card.
  return (
    <AuthGlassScreen showLogo={false}>
      <View style={styles.heading}>
        <WelcomeBearHeader />
        <Body muted>Inicia sesión para continuar.</Body>
      </View>
      {sessionNotice ? <FeedbackMessage>{sessionNotice}</FeedbackMessage> : null}
      <View style={styles.form}>
        <FormField
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          label="Correo electrónico"
          onChangeText={(value) => { setEmail(value); if (sessionNotice) clearSessionNotice(); }}
          returnKeyType="next"
          value={email}
        />
        <FormField
          autoComplete="current-password"
          label="Contraseña"
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          returnKeyType="done"
          secureTextEntry
          value={password}
        />
        <Text style={styles.forgotPassword}>
          <Link href={'/(auth)/forgot-password' as never} style={styles.link}>¿Olvidaste tu contraseña?</Link>
        </Text>
        <View style={styles.preferences}>
          <PreferenceToggle
            checked={rememberAccess}
            label="Recordar acceso en este dispositivo"
            onPress={() => {
              const next = !rememberAccess;
              setRememberAccess(next);
              if (!next) setEnableBiometrics(false);
            }}
          />
          <Text style={styles.preferenceHelp}>
            {rememberAccess
              ? 'Guardamos tu sesión cifrada y tu correo en este dispositivo. Tu contraseña nunca se almacena.'
              : 'Sin esta opción, tu sesión se borra al cerrar la app y no guardamos tu correo.'}
          </Text>
          {biometricAvailable ? (
            <PreferenceToggle
              checked={enableBiometrics}
              label={`Ingresar con ${biometricLabel.toLocaleLowerCase('es-BO')}`}
              onPress={() => {
                const next = !enableBiometrics;
                setEnableBiometrics(next);
                if (next) setRememberAccess(true);
              }}
            />
          ) : null}
        </View>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <AppButton
          disabled={!email.trim() || !password}
          label="Iniciar sesión"
          loading={busy}
          onPress={() => void submit()}
        />
      </View>
      <Text style={styles.accountPrompt}>
        ¿No tienes cuenta?{' '}
        <Link href="/(auth)/sign-up" style={styles.link}>Crear cuenta</Link>
      </Text>
      <LegalLinks />
    </AuthGlassScreen>
  );
}

function PreferenceToggle({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [styles.preferenceRow, pressed && styles.preferencePressed]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked ? <Text allowFontScaling={false} style={styles.checkmark}>✓</Text> : null}
      </View>
      <Text style={styles.preferenceLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  form: { gap: spacing.lg },
  accountPrompt: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  link: { color: colors.primary, fontWeight: '700' },
  forgotPassword: { marginTop: -spacing.md, textAlign: 'right', ...typography.caption },
  preferences: { gap: spacing.xs },
  preferenceRow: {
    minHeight: sizing.touchTarget,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  preferencePressed: { backgroundColor: colors.primarySoft },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkmark: { color: colors.white, fontSize: 16, fontWeight: '800' },
  preferenceLabel: { color: colors.text, flex: 1, ...typography.label },
  preferenceHelp: { color: colors.textSecondary, marginHorizontal: spacing.sm, ...typography.caption },
});
