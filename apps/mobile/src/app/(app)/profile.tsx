import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { IconButton } from '@/components/ui/IconButton';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { FormField } from '@/components/ui/FormField';
import { FormSection } from '@/components/ui/FormSection';
import { Screen } from '@/components/ui/Screen';
import { SettingsRow } from '@/components/ui/SettingsRow';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { AvatarEditor } from '@/modules/avatar/components/AvatarEditor';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { validateProfileInput, type ValidationErrors } from '@/modules/auth/validation';
import { profileMenuGroups } from '@/modules/profile/profile-menu';
import { updateOwnProfile } from '@/modules/profile/profile-service';

export default function ProfileScreen() {
  const { profile, user, replaceProfile, reloadProfile, signOut, rememberAccess, forgetThisDevice } = useAuth();
  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [lastName, setLastName] = useState(profile?.last_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  function clearError(field: 'firstName' | 'lastName' | 'phone') {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setMessage(null);
  }

  async function submit() {
    const checked = validateProfileInput({ firstName, lastName, phone });
    if (!checked.ok) {
      setErrors(checked.errors);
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
      setEditing(false);
    } catch (cause) {
      setMessage({
        tone: 'error',
        text: cause instanceof Error ? cause.message : 'No se pudo actualizar el perfil.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.screen} footer={<MarketplaceNav active="profile" />} header={<MarketplaceHeader brand title="Mi perfil" subtitle="Cuenta, actividad y trabajo" />}>
      <View style={styles.summary}>
        <UserAvatar name={profile ? `${profile.first_name} ${profile.last_name}` : 'Contrátame'} path={profile?.avatar_path} size={58} testID="profile-summary-avatar" />
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryName}>{profile ? `${profile.first_name} ${profile.last_name}` : 'Cuenta Contrátame!'}</Text>
          <Text numberOfLines={1} style={styles.summaryEmail}>{user?.email}</Text>
        </View>
        <IconButton accessibilityLabel="Editar datos personales" icon="edit" onPress={() => setEditing(true)} />
      </View>
      {editing ? (
        <FormSection label="Información personal">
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
          <FormField error={errors.phone} keyboardType="phone-pad" label="Teléfono (opcional)" onChangeText={(value) => { setPhone(value); clearError('phone'); }} placeholder="+591 70000000" value={phone} />
          {message?.tone === 'error' ? <ErrorMessage>{message.text}</ErrorMessage> : null}
          <AppButton icon="check" label="Guardar cambios" loading={busy} onPress={() => void submit()} />
          <AppButton label="Cancelar" disabled={busy} onPress={() => setEditing(false)} variant="ghost" />
        </FormSection>
      ) : message?.tone === 'success' ? <FeedbackMessage>{message.text}</FeedbackMessage> : null}

      {profileMenuGroups.map((group) => (
        <AccountGroup key={group.key} label={group.label}>
          {group.rows.map((row) => <SettingsRow key={row.key} icon={row.icon} title={row.title} subtitle={row.subtitle} onPress={() => router.push(row.href as never)} />)}
        </AccountGroup>
      ))}
      <AccountGroup label="Cuenta">
        <SettingsRow icon="edit" title="Datos personales" subtitle="Foto, nombre, apellido y teléfono" onPress={() => setEditing(true)} />
        <SettingsRow icon="mail" title="Correo electrónico" subtitle={user?.email ?? 'Correo de tu cuenta'} />
        <SettingsRow icon="lock" title="Cambiar contraseña" subtitle="Actualiza la clave de acceso a tu cuenta" onPress={() => router.push('/(app)/change-password' as never)} />
        {rememberAccess ? <SettingsRow icon="lock" title="Dejar de recordar este dispositivo" subtitle="Borra el acceso recordado y la biometría; al cerrar la app deberás iniciar sesión" onPress={() => Alert.alert('Dejar de recordar este dispositivo', 'Se borrarán tu correo recordado, el acceso biométrico y la sesión guardada en este dispositivo. Seguirás conectado hasta cerrar la app.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Dejar de recordar', style: 'destructive', onPress: () => void forgetThisDevice() }])} /> : null}
        <SettingsRow danger icon="logout" title="Cerrar sesión" onPress={() => Alert.alert('Cerrar sesión', '¿Quieres salir de Contrátame?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Cerrar sesión', style: 'destructive', onPress: () => void signOut() }])} />
      </AccountGroup>
    </Screen>
  );
}

function AccountGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.group}><Text style={styles.groupLabel}>{label}</Text><View style={styles.groupSurface}>{children}</View></View>;
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.transparent, paddingHorizontal: spacing.xs, paddingVertical: spacing.lg, borderTopWidth: 2, borderBottomWidth: 1, borderColor: colors.border, borderTopColor: colors.ink },
  summaryCopy: { flex: 1, gap: spacing.xs },
  summaryName: { color: colors.text, ...typography.section },
  summaryEmail: { color: colors.textSecondary, ...typography.caption },
  group: { gap: spacing.sm },
  groupLabel: { paddingHorizontal: spacing.xs, color: colors.textSecondary, ...typography.overline },
  groupSurface: { overflow: 'hidden', borderTopWidth: 2, borderTopColor: colors.ink, backgroundColor: colors.transparent },
});
