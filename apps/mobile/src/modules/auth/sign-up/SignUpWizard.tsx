import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthGlassScreen } from '@/components/brand/AuthGlassScreen';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { Body, DisplayTitle, ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import {
  hasErrors,
  nextStep,
  previousStep,
  signUpStepTitles,
  stepForSignUpError,
  stepProgress,
  validateStep,
  type SignUpStep,
} from '@/modules/auth/sign-up/sign-up-flow';
import type { RegistrationInput, ValidationErrors } from '@/modules/auth/validation';
import type { PreparedAvatar } from '@/modules/avatar/avatar-service';
import { SignUpAvatarPicker } from '@/modules/avatar/components/SignUpAvatarPicker';
import { savePendingAvatar } from '@/modules/avatar/pending-avatar';
import { LegalLinks } from '@/modules/legal/components/LegalLinks';
import { currentLegalVersions, legalConfig } from '@/modules/legal/legal-config';

const empty: RegistrationInput = { firstName: '', lastName: '', email: '', phone: '', password: '', passwordConfirmation: '' };

/** IMP-032 / RF-177..RF-183. */
export function SignUpWizard({ initialStep = 'welcome' }: { initialStep?: SignUpStep }) {
  const { signUp, finishSignUp } = useAuth();
  const [step, setStep] = useState<SignUpStep>(initialStep);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [consentError, setConsentError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [photo, setPhoto] = useState<PreparedAvatar | null>(null);
  const submitting = useRef(false);

  const goBack = useCallback(() => {
    const previous = previousStep(step);
    if (!previous) return false;
    setErrors({});
    setConsentError(null);
    setFailure(null);
    setStep(previous);
    return true;
  }, [step]);

  // Android back moves between steps instead of leaving the form.
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => goBack() || step === 'creating');
    return () => subscription.remove();
  }, [goBack, step]));

  function change(field: keyof RegistrationInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function advance() {
    const result = validateStep(step, form, accepted);
    if (hasErrors(result)) {
      setErrors(result.errors);
      setConsentError(result.consent ?? null);
      return;
    }
    setErrors({});
    setConsentError(null);
    if (step === 'consent') { void create(); return; }
    setStep(nextStep(step));
  }

  async function create() {
    if (submitting.current) return;
    submitting.current = true;
    setFailure(null);
    setStep('creating');
    try {
      await signUp(form, { legal: currentLegalVersions(), deferVerification: true });
      if (photo) await savePendingAvatar(form.email, photo).catch(() => undefined);
      setStep('created');
    } catch (cause) {
      const target = stepForSignUpError(cause);
      setStep(target.step);
      if (target.field) setErrors({ [target.field]: target.message });
      else setFailure(target.message);
    } finally {
      submitting.current = false;
    }
  }

  const progress = stepProgress(step);
  const back = previousStep(step) && step !== 'welcome';

  return (
    <AuthGlassScreen longForm>
      <View style={styles.header}>
        {back ? (
          <Pressable accessibilityLabel="Volver al paso anterior" accessibilityRole="button" hitSlop={8} onPress={goBack} style={styles.backButton}>
            <Text style={styles.backLabel}>‹ Atrás</Text>
          </Pressable>
        ) : null}
        {progress ? (
          <View accessibilityLabel={`Paso ${progress.index} de ${progress.total}: ${signUpStepTitles[step]}`} accessible style={styles.progress}>
            <Text style={styles.eyebrow}>PASO {progress.index} DE {progress.total}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${(progress.index / progress.total) * 100}%` }]} />
            </View>
          </View>
        ) : null}
      </View>

      {step === 'welcome' ? (
        <>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>ÚNETE A CONTRÁTAME!</Text>
            <DisplayTitle>Bienvenida</DisplayTitle>
            <Body muted>Encuentra trabajadores de confianza cerca de ti y coordina todo dentro de la app.</Body>
          </View>
          <View style={styles.note} testID="client-first-note">
            <Text style={styles.noteTitle}>Todas las cuentas comienzan como cliente</Text>
            <Text style={styles.noteBody}>No necesitas elegir un rol. Si ofreces servicios, después podrás crear tu perfil laboral desde Mi perfil; el equipo lo revisa antes de publicarlo.</Text>
          </View>
          <AppButton label="Comenzar" onPress={() => setStep('access')} />
          <Text style={styles.accountPrompt}>
            ¿Ya tienes una cuenta?{' '}
            <Link href="/(auth)/sign-in" style={styles.link}>Iniciar sesión</Link>
          </Text>
          <LegalLinks />
        </>
      ) : null}

      {step === 'access' ? (
        <>
          <StepHeading title={signUpStepTitles.access} subtitle="Usarás este correo y contraseña para ingresar." />
          <FormField autoCapitalize="none" autoComplete="email" error={errors.email} keyboardType="email-address" label="Correo electrónico" onChangeText={(value) => change('email', value)} returnKeyType="next" value={form.email} />
          <FormField autoComplete="new-password" error={errors.password} helperText="Mínimo 8 caracteres. Nunca la guardamos en el dispositivo." label="Contraseña" onChangeText={(value) => change('password', value)} returnKeyType="next" secureTextEntry value={form.password} />
          <FormField autoComplete="new-password" error={errors.passwordConfirmation} label="Confirmar contraseña" onChangeText={(value) => change('passwordConfirmation', value)} onSubmitEditing={advance} returnKeyType="done" secureTextEntry value={form.passwordConfirmation} />
          <AppButton label="Continuar" onPress={advance} />
        </>
      ) : null}

      {step === 'personal' ? (
        <>
          <StepHeading title={signUpStepTitles.personal} subtitle="Así te verán los trabajadores con los que coordines." />
          <FormField autoComplete="given-name" error={errors.firstName} label="Nombre" onChangeText={(value) => change('firstName', value)} returnKeyType="next" value={form.firstName} />
          <FormField autoComplete="family-name" error={errors.lastName} label="Apellido" onChangeText={(value) => change('lastName', value)} returnKeyType="next" value={form.lastName} />
          <FormField error={errors.phone} helperText="Opcional. Formato internacional." keyboardType="phone-pad" label="Teléfono (opcional)" onChangeText={(value) => change('phone', value)} onSubmitEditing={advance} placeholder="+591 70000000" returnKeyType="done" value={form.phone} />
          <AppButton label="Continuar" onPress={advance} />
        </>
      ) : null}

      {step === 'photo' ? (
        <>
          <StepHeading title={signUpStepTitles.photo} subtitle="Opcional. Una foto ayuda a generar confianza; puedes agregarla después." />
          <SignUpAvatarPicker name={`${form.firstName} ${form.lastName}`.trim()} onChange={setPhoto} value={photo} />
          <AppButton label={photo ? 'Continuar' : 'Omitir por ahora'} onPress={advance} variant={photo ? 'primary' : 'secondary'} />
        </>
      ) : null}

      {step === 'consent' ? (
        <>
          <StepHeading title={signUpStepTitles.consent} subtitle="Antes de crear tu cuenta." />
          <View style={styles.tips}>
            {[
              'Nunca compartas tu contraseña ni códigos de verificación.',
              'Coordina y conversa dentro de la app; desconfía de pedidos de pago por adelantado.',
              'Confirmaremos tu correo antes de activar la cuenta.',
            ].map((tip) => <Text key={tip} style={styles.tip}>• {tip}</Text>)}
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
            onPress={() => { setAccepted((value) => !value); setConsentError(null); }}
            style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}
          >
            <View style={[styles.checkbox, accepted && styles.checkboxChecked]}>{accepted ? <Text style={styles.checkmark}>✓</Text> : null}</View>
            <Text style={styles.checkLabel}>Leí y acepto los Términos y condiciones y la Política de privacidad.</Text>
          </Pressable>
          <LegalLinks />
          {legalConfig.terms.isDraft || legalConfig.privacy.isDraft ? (
            <Text style={styles.draftNote}>Versión {legalConfig.terms.version} (borrador pendiente de revisión legal). Registramos la versión que aceptas.</Text>
          ) : null}
          {consentError ? <ErrorMessage>{consentError}</ErrorMessage> : null}
          {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
          <AppButton disabled={!accepted} label="Crear cuenta" onPress={advance} />
        </>
      ) : null}

      {step === 'creating' ? (
        <View accessibilityLiveRegion="polite" style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <DisplayTitle>Creando tu cuenta</DisplayTitle>
          <Body muted>Esto toma unos segundos.</Body>
        </View>
      ) : null}

      {step === 'created' ? (
        <View style={styles.center}>
          <Text style={styles.eyebrow}>LISTO</Text>
          <DisplayTitle>Cuenta creada</DisplayTitle>
          <Body muted>Te enviamos un correo a {form.email.trim()}. Ábrelo para confirmar tu cuenta y empezar como cliente.</Body>
          <AppButton label="Continuar" onPress={finishSignUp} />
        </View>
      ) : null}
    </AuthGlassScreen>
  );
}

function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.heading}>
      <DisplayTitle>{title}</DisplayTitle>
      <Body muted>{subtitle}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  backButton: { alignSelf: 'flex-start', minHeight: sizing.touchTarget, justifyContent: 'center' },
  backLabel: { color: colors.primary, ...typography.label },
  progress: { gap: spacing.xs },
  progressTrack: { height: 6, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: radii.pill, backgroundColor: colors.primary },
  heading: { gap: spacing.xs },
  eyebrow: { color: colors.primary, ...typography.overline },
  note: { gap: spacing.xs, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.primarySoft },
  noteTitle: { color: colors.navy, ...typography.bodyStrong },
  noteBody: { color: colors.text, ...typography.caption },
  accountPrompt: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  link: { color: colors.primary, fontWeight: '700' },
  tips: { gap: spacing.xs },
  tip: { color: colors.text, ...typography.body },
  checkRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radii.md },
  pressed: { opacity: 0.8 },
  checkbox: { width: 24, height: 24, borderRadius: radii.sm, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkmark: { color: colors.surface, fontWeight: '800' },
  checkLabel: { flex: 1, color: colors.text, ...typography.body },
  draftNote: { color: colors.textSecondary, ...typography.caption },
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
});
