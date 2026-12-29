import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Body, DisplayTitle } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { shouldShowEmailVerification } from '@/modules/auth/access-state';
import { useAuth } from '@/modules/auth/auth-context';
import { classifyAuthFailure, type AuthFailureFeedback } from '@/modules/auth/auth-feedback';

type Action = 'resend' | 'check';
type Feedback =
  | { kind: 'resent' }
  | { kind: 'notConfirmed' }
  | { kind: 'failure'; action: Action; failure: AuthFailureFeedback };

/**
 * RF-003. IMP-046 redesign: the destination address is always visible, every
 * outcome (waiting, sent, not yet confirmed, network error, rate limit) is
 * shown inline and the account is never presented as active until
 * checkVerification() reports the real state from Supabase Auth.
 */
export default function VerifyEmailScreen() {
  const { state, pendingEmail, resendConfirmation, checkVerification, signOut } = useAuth();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busyAction, setBusyAction] = useState<Action | 'signOut' | null>(null);
  const [confirmSwitch, setConfirmSwitch] = useState(false);

  async function run(action: Action) {
    setBusyAction(action);
    setFeedback(null);
    try {
      if (action === 'resend') {
        await resendConfirmation();
        setFeedback({ kind: 'resent' });
      } else {
        const verified = await checkVerification();
        if (!verified) setFeedback({ kind: 'notConfirmed' });
      }
    } catch (cause) {
      setFeedback({ kind: 'failure', action, failure: classifyAuthFailure(cause) });
    } finally {
      setBusyAction(null);
    }
  }

  async function switchEmail() {
    setBusyAction('signOut');
    try {
      await signOut();
    } catch (cause) {
      setFeedback({ kind: 'failure', action: 'check', failure: classifyAuthFailure(cause) });
      setBusyAction(null);
    } finally {
      setConfirmSwitch(false);
    }
  }

  if (!shouldShowEmailVerification(state)) return <Redirect href="/" />;

  return (
    <Screen contentStyle={styles.screen}>
      <StatusBar style="dark" />
      <BrandLogo width={132} />
      <View style={styles.body}>
        <View style={styles.hero}>
          <View style={styles.icon}>
            <AppIcon name="mail" size={sizing.iconLg} />
          </View>
          <StatusBadge label="Pendiente de confirmación" tone="warning" />
        </View>
        <View style={styles.heading}>
          <DisplayTitle>Confirma tu correo</DisplayTitle>
          <Body>Enviamos un enlace de confirmación a:</Body>
          {pendingEmail ? (
            <Text selectable style={styles.email} testID="verify-email-address">{pendingEmail}</Text>
          ) : (
            <Body muted>No tenemos el correo de destino en este dispositivo. Usa otro correo para volver a ingresar.</Body>
          )}
        </View>
        <View style={styles.steps}>
          {[
            'Abre el correo en este teléfono.',
            'Toca el enlace de confirmación.',
            'Vuelve aquí y toca «Ya lo confirmé».',
          ].map((text, index) => (
            <View key={text} style={styles.stepRow}>
              <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index + 1}</Text></View>
              <Text style={styles.stepText}>{text}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.note}>Hasta confirmar tu correo no podrás entrar a tu cuenta. Si no lo ves, revisa Spam o Promociones.</Text>

        {feedback?.kind === 'resent' ? (
          <InlineFeedbackBanner icon="mail" title="Correo reenviado" message={`Enviamos un nuevo enlace a ${pendingEmail ?? 'tu correo'}.`} tone="success" />
        ) : null}
        {feedback?.kind === 'notConfirmed' ? (
          <InlineFeedbackBanner title="Todavía no está confirmado" message="Aún no detectamos la confirmación. Abre el enlace del correo en este dispositivo y vuelve a intentarlo." tone="info" />
        ) : null}
        {feedback?.kind === 'failure' ? (
          <InlineFeedbackBanner
            action={feedback.failure.retryable ? { label: 'Reintentar', loading: busyAction === feedback.action, onPress: () => void run(feedback.action) } : undefined}
            message={feedback.failure.detail ? `${feedback.failure.message} Detalle: ${feedback.failure.detail}` : feedback.failure.message}
            title={feedback.failure.title}
            tone={feedback.failure.kind === 'rateLimit' ? 'warning' : 'danger'}
          />
        ) : null}
      </View>

      <View style={styles.actions}>
        <AppButton disabled={busyAction !== null && busyAction !== 'check'} label="Ya lo confirmé" loading={busyAction === 'check'} onPress={() => void run('check')} />
        <AppButton
          disabled={!pendingEmail || (busyAction !== null && busyAction !== 'resend')}
          label="Reenviar correo"
          loading={busyAction === 'resend'}
          onPress={() => void run('resend')}
          variant="secondary"
        />
        <AppButton
          disabled={busyAction !== null && busyAction !== 'signOut'}
          label="Usar otro correo"
          loading={busyAction === 'signOut'}
          onPress={() => setConfirmSwitch(true)}
          variant="ghost"
        />
      </View>

      <ConfirmationDialog
        busy={busyAction === 'signOut'}
        cancelLabel="Seguir aquí"
        confirmLabel="Usar otro correo"
        icon="mail"
        message="Cerraremos esta sesión para que puedas iniciar sesión o crear la cuenta con otro correo. Esta cuenta seguirá sin confirmar."
        onCancel={() => setConfirmSwitch(false)}
        onConfirm={() => void switchEmail()}
        testID="use-another-email-dialog"
        title="¿Usar otro correo?"
        visible={confirmSwitch}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xl, paddingTop: spacing.lg },
  body: { gap: spacing.lg },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  heading: { gap: spacing.sm },
  email: { color: colors.text, ...typography.bodyStrong },
  steps: { gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepNumber: { width: 28, height: 28, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  stepNumberText: { color: colors.primary, ...typography.label },
  stepText: { flex: 1, color: colors.text, ...typography.body },
  note: { color: colors.textSecondary, ...typography.caption },
  actions: { marginTop: 'auto', gap: spacing.sm },
});
