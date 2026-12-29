import { router } from 'expo-router';
import { useState } from 'react';

import { AppButton } from '@/components/ui/AppButton';
import { BoliviaPhoneField } from '@/components/ui/BoliviaPhoneField';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { useAuth } from '@/modules/auth/auth-context';
import { boliviaPhoneError } from '@/modules/auth/bolivia-phone';
import { validateProfileInput, type ValidationErrors } from '@/modules/auth/validation';
import { AvatarEditor } from '@/modules/avatar/components/AvatarEditor';
import { profileUpdateFailureMessage, updateOwnProfile } from '@/modules/profile/profile-service';

export default function PersonalInfoScreen() {
  const { profile, replaceProfile, reloadProfile } = useAuth();
  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [lastName, setLastName] = useState(profile?.last_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function clearError(field: 'firstName' | 'lastName' | 'phone') {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setMessage(null);
  }

  function cancel() {
    setFirstName(profile?.first_name ?? '');
    setLastName(profile?.last_name ?? '');
    setPhone(profile?.phone ?? '');
    setErrors({});
    setMessage(null);
    router.back();
  }

  async function submit() {
    if (busy) return;
    const checked = validateProfileInput({ firstName, lastName, phone });
    // An untouched saved number never blocks editing the name.
    const phoneError = phone === (profile?.phone ?? '') ? undefined : boliviaPhoneError(phone);
    if (!checked.ok || phoneError) {
      setErrors({ ...(checked.ok ? {} : checked.errors), ...(phoneError ? { phone: phoneError } : {}) });
      return;
    }
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      replaceProfile(await updateOwnProfile(checked.value));
      setFirstName(checked.value.firstName);
      setLastName(checked.value.lastName);
      setPhone(checked.value.phone);
      setMessage({ tone: 'success', text: 'Tus datos se actualizaron correctamente.' });
    } catch (cause) {
      setMessage({ tone: 'error', text: profileUpdateFailureMessage(cause) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen header={<MarketplaceHeader back={() => router.back()} title="Datos personales" subtitle="Foto, nombre, apellido y teléfono" />}>
      {profile ? (
        <AvatarEditor
          avatarPath={profile.avatar_path}
          name={`${profile.first_name} ${profile.last_name}`}
          onChanged={reloadProfile}
          profileId={profile.id}
        />
      ) : null}
      <FormField autoComplete="given-name" error={errors.firstName} label="Nombre" onChangeText={(value) => { setFirstName(value); clearError('firstName'); }} value={firstName} />
      <FormField autoComplete="family-name" error={errors.lastName} label="Apellido" onChangeText={(value) => { setLastName(value); clearError('lastName'); }} value={lastName} />
      <BoliviaPhoneField error={errors.phone} onChange={(value) => { setPhone(value); clearError('phone'); }} savedValue={profile?.phone} value={phone} />
      {message?.tone === 'error' ? <ErrorMessage>{message.text}</ErrorMessage> : null}
      {message?.tone === 'success' ? <FeedbackMessage>{message.text}</FeedbackMessage> : null}
      <AppButton icon="check" label="Guardar cambios" loading={busy} onPress={() => void submit()} />
      <AppButton label="Cancelar" disabled={busy} onPress={cancel} variant="ghost" />
    </Screen>
  );
}
