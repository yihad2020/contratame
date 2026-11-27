import { Link, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FormField } from '@/components/ui/FormField';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { MascotImage } from '@/components/ui/MascotImage';
import { Screen } from '@/components/ui/Screen';
import { StepProgress } from '@/components/ui/StepProgress';
import { StepTransition } from '@/components/ui/StepTransition';
import { Body, DisplayTitle, Title } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { classifyAuthFailure, type AuthFailureKind } from '@/modules/auth/auth-feedback';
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

const safetyTips: { icon: AppIconName; text: string }[] = [
  { icon: 'lock', text: 'Nunca compartas tu contraseña ni códigos de verificación.' },
  { icon: 'chat', text: 'Coordina y conversa dentro de la app; desconfía de pedidos de pago por adelantado.' },
  { icon: 'mail', text: 'Confirmaremos tu correo antes de activar la cuenta.' },
];

/**
 * IMP-032 / RF-177..RF-183 (flow and validation).
 * IMP-046: visual redesign on the warm paper background. The state machine,
 * validations and submission logic are unchanged.
 */
export function SignUpWizard({ initialStep = 'welcome' }: { initialStep?: SignUpStep }) {
  const { signUp, finishSignUp } = useAuth();
  const [step, setStep] = useState<SignUpStep>(initialStep);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [consentError, setConsentError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // IMP-046 (presentation only): what kind of server failure to describe and whether to offer «Reintentar».
  const [failureKind, setFailureKind] = useState<AuthFailureKind | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [accepted, setAccepted] = useState(false);
  const [photo, setPhoto] = useState<PreparedAvatar | null>(null);
  const submitting = useRef(false);

  const goBack = useCallback(() => {
    const previous = previousStep(step);
    if (!previous) return false;
    setErrors({});
    setConsentError(null);
    setFailure(null);
    setDirection(-1);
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
    setDirection(1);
    setStep(nextStep(step));
  }

  async function create() {
    if (submitting.current) return;
    submitting.current = true;
    setFailure(null);
    setFailureKind(null);
    setDirection(1);
    setStep('creating');
    try {
      await signUp(form, { legal: currentLegalVersions(), deferVerification: true });
      if (photo) await savePendingAvatar(form.email, photo).catch(() => undefined);
      setStep('created');
    } catch (cause) {
      const target = stepForSignUpError(cause);
      setFailureKind(classifyAuthFailure(cause).kind);
      setDirection(-1);
      setStep(target.step);
      if (target.field) setErrors({ [target.field]: target.message });
      else setFailure(target.message);
    } finally {
      submitting.current = false;
    }
  }

  const progress = stepProgress(step);
  const back = previousStep(step) && step !== 'welcome';
  const failureBanner = failure ? (
    <InlineFeedbackBanner
      action={failureKind === 'network' && step === 'consent' && accepted ? { label: 'Reintentar', onPress: advance } : undefined}
      message={failure}
      testID="sign-up-failure"
      title={failureKind === 'network' ? 'No pudimos conectar' : failureKind === 'rateLimit' ? 'Demasiados intentos' : 'No pudimos crear la cuenta'}
      tone={failureKind === 'rateLimit' ? 'warning' : 'danger'}
    />
  ) : null;

  return (
    <Screen contentStyle={styles.screen}>
      <StatusBar style="dark" />
      {step !== 'welcome' ? (
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {back ? (
              <Pressable
                accessibilityLabel="Volver al paso anterior"
                accessibilityRole="button"
                onPress={goBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
              >
                <AppIcon color={colors.ink} name="back" size={sizing.iconMd} />
              </Pressable>
            ) : <View style={styles.backSpacer} />}
            <Text accessibilityRole="header" style={styles.headerTitle}>Crear tu cuenta</Text>
          </View>
          {progress ? <StepProgress current={progress.index} stepTitle={signUpStepTitles[step]} total={progress.total} variant="dots" /> : null}
          {step === 'created' ? <StepProgress complete current={4} label="Registro completo" total={4} variant="dots" /> : null}
        </View>
      ) : null}

      <StepTransition direction={direction} stepKey={step}>
        {step === 'welcome' ? (
          <StepLayout footer={(
            <>
              <AppButton label="Comenzar" onPress={() => { setDirection(1); setStep('access'); }} />
              <Text style={styles.accountPrompt}>
                ¿Ya tienes una cuenta?{' '}
                <Link href="/(auth)/sign-in" style={styles.link}>Iniciar sesión</Link>
              </Text>
              <LegalLinks />
            </>
          )}>
            <View style={styles.brandRow}>
              <BrandLogo width={148} />
              <View style={styles.place}>
                <AppIcon color={colors.textSecondary} name="location" size={sizing.iconSm} />
                <Text style={styles.placeLabel}>Santa Cruz de la Sierra, Bolivia</Text>
              </View>
            </View>
            <MascotImage size={148} />
            <View style={styles.heading}>
              <DisplayTitle>Crear tu cuenta</DisplayTitle>
              <Body muted>Encuentra trabajadores de confianza cerca de ti y coordina todo dentro de la app.</Body>
            </View>
            <View style={styles.note} testID="client-first-note">
              <AppIcon color={colors.primary} name="account" size={sizing.iconMd} />
              <View style={styles.noteCopy}>
                <Text style={styles.noteTitle}>Todas las cuentas comienzan como cliente</Text>
                <Text style={styles.noteBody}>No necesitas elegir un rol. Si ofreces servicios, después podrás crear tu perfil laboral desde Mi perfil; el equipo lo revisa antes de publicarlo.</Text>
              </View>
            </View>
          </StepLayout>
        ) : null}

        {step === 'access' ? (
          <StepLayout footer={<AppButton label="Continuar" onPress={advance} />}>
            <StepHeading title={signUpStepTitles.access} subtitle="Usarás este correo y contraseña para ingresar." />
            <FormField autoCapitalize="none" autoComplete="email" error={errors.email} keyboardType="email-address" label="Correo electrónico" onChangeText={(value) => change('email', value)} returnKeyType="next" value={form.email} />
            <FormField autoComplete="new-password" error={errors.password} helperText="Mínimo 8 caracteres. Nunca la guardamos en el dispositivo." label="Contraseña" onChangeText={(value) => change('password', value)} returnKeyType="next" secureTextEntry value={form.password} />
            <FormField autoComplete="new-password" error={errors.passwordConfirmation} label="Confirmar contraseña" onChangeText={(value) => change('passwordConfirmation', value)} onSubmitEditing={advance} returnKeyType="done" secureTextEntry value={form.passwordConfirmation} />
          </StepLayout>
        ) : null}

        {step === 'personal' ? (
          <StepLayout footer={<AppButton label="Continuar" onPress={advance} />}>
            <StepHeading title={signUpStepTitles.personal} subtitle="Así te verán los trabajadores con los que coordines." />
            <FormField autoComplete="given-name" error={errors.firstName} label="Nombre" onChangeText={(value) => change('firstName', value)} returnKeyType="next" value={form.firstName} />
            <FormField autoComplete="family-name" error={errors.lastName} label="Apellido" onChangeText={(value) => change('lastName', value)} returnKeyType="next" value={form.lastName} />
            <FormField error={errors.phone} helperText="Opcional. Formato internacional." keyboardType="phone-pad" label="Teléfono (opcional)" onChangeText={(value) => change('phone', value)} onSubmitEditing={advance} placeholder="+591 70000000" returnKeyType="done" value={form.phone} />
            {failureBanner}
          </StepLayout>
        ) : null}

        {step === 'photo' ? (
          <StepLayout footer={<AppButton label={photo ? 'Continuar' : 'Omitir por ahora'} onPress={advance} variant={photo ? 'primary' : 'secondary'} />}>
            <StepHeading optional title={signUpStepTitles.photo} subtitle="Una foto ayuda a generar confianza. Puedes agregarla ahora o después desde Mi perfil." />
            <SignUpAvatarPicker name={`${form.firstName} ${form.lastName}`.trim()} onChange={setPhoto} value={photo} />
          </StepLayout>
        ) : null}

        {step === 'consent' ? (
          <StepLayout footer={<AppButton disabled={!accepted} label="Crear cuenta" onPress={advance} />}>
            <StepHeading title={signUpStepTitles.consent} subtitle="Antes de crear tu cuenta." />
            <View style={styles.tips}>
              {safetyTips.map((tip) => (
                <View key={tip.text} style={styles.tip}>
                  <AppIcon color={colors.green} name={tip.icon} size={sizing.iconSm} />
                  <Text style={styles.tipText}>{tip.text}</Text>
                </View>
              ))}
            </View>
            <View style={styles.consentGroup}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: accepted }}
                onPress={() => { setAccepted((value) => !value); setConsentError(null); }}
                style={({ pressed }) => [styles.checkRow, consentError && styles.checkRowError, pressed && styles.pressed]}
              >
                <View style={[styles.checkbox, accepted && styles.checkboxChecked, consentError && styles.checkboxError]}>{accepted ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                <Text style={styles.checkLabel}>Leí y acepto los Términos y condiciones y la Política de privacidad.</Text>
              </Pressable>
              {consentError ? <Text accessibilityRole="alert" style={styles.fieldError}>{consentError}</Text> : null}
            </View>
            <LegalLinks />
            {legalConfig.terms.isDraft || legalConfig.privacy.isDraft ? (
              <Text style={styles.draftNote}>Versión {legalConfig.terms.version} (borrador pendiente de revisión legal). Registramos la versión que aceptas.</Text>
            ) : null}
            {failureBanner}
          </StepLayout>
        ) : null}

        {step === 'creating' ? (
          <View accessibilityLiveRegion="polite" style={styles.center}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Title>Creando tu cuenta</Title>
            <Body muted>Registrando tus datos de forma segura.</Body>
          </View>
        ) : null}

        {step === 'created' ? (
          <StepLayout footer={<AppButton label="Continuar" onPress={finishSignUp} />}>
            <View style={styles.createdHero}>
              <View style={styles.successCircle}>
                <AppIcon color={colors.success} name="check" size={44} />
              </View>
              <DisplayTitle>Cuenta creada</DisplayTitle>
              <Body muted>Te enviamos un enlace de confirmación a:</Body>
              <Text selectable style={styles.email}>{form.email.trim()}</Text>
            </View>
            <View style={styles.mailNote}>
              <AppIcon color={colors.warning} name="mail" size={sizing.iconMd} />
              <Text style={styles.mailNoteText}>Ábrelo en este teléfono y toca el enlace para confirmar tu cuenta y empezar como cliente. Si no lo encuentras, revisa Spam o Promociones.</Text>
            </View>
          </StepLayout>
        ) : null}
      </StepTransition>
    </Screen>
  );
}

/** Content on top, the main action at the bottom of the content area. */
function StepLayout({ children, footer }: PropsWithChildren<{ footer: ReactNode }>) {
  return (
    <View style={styles.step}>
      <View style={styles.stepBody}>{children}</View>
      <View style={styles.stepFooter}>{footer}</View>
    </View>
  );
}

function StepHeading({ title, subtitle, optional = false }: { title: string; subtitle: string; optional?: boolean }) {
  return (
    <View style={styles.heading}>
      <View style={styles.titleRow}>
        <Title>{title}</Title>
        {optional ? <Text style={styles.optionalTag}>Opcional</Text> : null}
      </View>
      <Body muted>{subtitle}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.sm },
  header: { gap: spacing.md },
  headerRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  backButton: { width: sizing.touchTarget, height: sizing.touchTarget, marginLeft: -spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  backPressed: { backgroundColor: colors.surfaceMuted },
  backSpacer: { width: spacing.xs },
  headerTitle: { flex: 1, color: colors.ink, ...typography.section },
  step: { flex: 1, gap: spacing.xl },
  stepBody: { gap: spacing.lg },
  stepFooter: { marginTop: 'auto', gap: spacing.md },
  brandRow: { gap: spacing.sm, paddingTop: spacing.lg },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  placeLabel: { color: colors.textSecondary, ...typography.label },
  heading: { gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  optionalTag: { color: colors.textSecondary, ...typography.caption, fontWeight: '700', paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.primarySoft, backgroundColor: colors.surface },
  noteCopy: { flex: 1, gap: spacing.xs },
  noteTitle: { color: colors.navy, ...typography.bodyStrong },
  noteBody: { color: colors.text, ...typography.caption },
  accountPrompt: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  link: { color: colors.primary, fontWeight: '700' },
  tips: { gap: spacing.md, paddingVertical: spacing.xs },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  tipText: { flex: 1, color: colors.text, ...typography.body },
  consentGroup: { gap: spacing.xs },
  checkRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  checkRowError: { borderColor: colors.danger },
  pressed: { opacity: 0.8 },
  checkbox: { width: 24, height: 24, borderRadius: radii.sm, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkboxError: { borderColor: colors.danger },
  checkmark: { color: colors.surface, fontWeight: '800' },
  checkLabel: { flex: 1, color: colors.text, ...typography.body },
  fieldError: { color: colors.danger, ...typography.caption },
  draftNote: { color: colors.textSecondary, ...typography.caption },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  createdHero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  successCircle: { width: 80, height: 80, marginBottom: spacing.sm, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.successSoft },
  email: { color: colors.text, textAlign: 'center', ...typography.bodyStrong },
  mailNote: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.warningSoft },
  mailNoteText: { flex: 1, color: colors.text, ...typography.body },
});
