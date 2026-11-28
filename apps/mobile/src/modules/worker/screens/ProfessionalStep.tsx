import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { FormField } from '@/components/ui/FormField';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { OnboardingScaffold } from '@/modules/worker/components/OnboardingScaffold';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { summarizeFieldErrors, workerSteps } from '@/modules/worker/onboarding-steps';
import { isWorkerConnectionFailure, workerFailureMessage } from '@/modules/worker/worker-errors';
import { validateProfessionalProfile } from '@/modules/worker/validation';
import { saveProfessionalProfile } from '@/modules/worker/worker-service';

const fieldLabels = { bio: 'Biografía laboral', years: 'Años de experiencia' };

export function ProfessionalStep() {
  const { draft, reload } = useWorkerOnboarding();
  const initialBio = draft?.worker.bio ?? '';
  const initialYears = draft?.worker.years_experience?.toString() ?? '';
  const [bio, setBio] = useState(initialBio);
  const [years, setYears] = useState(initialYears);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<{ message: string; connection: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  /** Saves the step. Resolves true only when the draft was persisted and reloaded. */
  async function persist() {
    if (!draft || savingRef.current) return false;
    const checked = validateProfessionalProfile(bio, years);
    if (!checked.ok) { setErrors(checked.errors); return false; }
    savingRef.current = true; setSaving(true); setFailure(null); setErrors({});
    try {
      await saveProfessionalProfile(draft.worker.id, checked.value.bio, checked.value.yearsExperience);
      await reload();
      return true;
    } catch (cause) {
      setFailure({ message: workerFailureMessage(cause, 'No se pudo guardar el perfil laboral.', 'save professional profile'), connection: isWorkerConnectionFailure(cause) });
      return false;
    } finally { savingRef.current = false; setSaving(false); }
  }

  async function save() {
    if (await persist()) router.push('/(app)/worker-onboarding/step/2' as never);
  }

  const invalid = summarizeFieldErrors(errors, fieldLabels);
  return (
    <OnboardingScaffold
      step={1}
      title={workerSteps[1].title}
      description={workerSteps[1].purpose}
      onNext={() => void save()}
      nextLoading={saving}
      dirty={bio !== initialBio || years !== initialYears}
      onSaveAndExit={persist}
    >
      {invalid.length ? <InlineFeedbackBanner items={invalid} testID="validation-summary" title="Revisa los campos marcados" tone="danger" /> : null}
      <FormField
        label="Biografía laboral"
        multiline
        numberOfLines={6}
        maxLength={600}
        value={bio}
        onChangeText={setBio}
        error={errors.bio}
        helperText={`${Array.from(bio.trim()).length}/600 · mínimo 40 caracteres`}
        placeholder="Describe tu experiencia, la forma en que trabajas y el tipo de ayuda que ofreces."
      />
      <FormField
        label="Años de experiencia"
        keyboardType="number-pad"
        maxLength={2}
        value={years}
        onChangeText={setYears}
        error={errors.years}
        helperText="Puedes indicar 0 si estás comenzando."
        placeholder="0"
      />
      {failure ? (
        <InlineFeedbackBanner
          action={failure.connection ? { label: 'Reintentar', loading: saving, onPress: () => void save() } : undefined}
          message={failure.message}
          title={failure.connection ? 'No pudimos conectar' : 'No se pudo guardar'}
          tone="danger"
        />
      ) : null}
    </OnboardingScaffold>
  );
}
