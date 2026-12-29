import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { FormField } from '@/components/ui/FormField';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { InlineChoice } from '@/modules/worker/components/InlineChoice';
import { OnboardingScaffold } from '@/modules/worker/components/OnboardingScaffold';
import { WorkerSurface } from '@/modules/worker/components/WorkerSurface';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { summarizeFieldErrors, workerSteps } from '@/modules/worker/onboarding-steps';
import { workerFailureMessage } from '@/modules/worker/worker-errors';
import { pricingLabels, type PricingType, type WorkerService } from '@/modules/worker/types';
import { validateService } from '@/modules/worker/validation';
import { deleteWorkerService, saveWorkerService } from '@/modules/worker/worker-service';

const fieldLabels = { category: 'Categoría', title: 'Título', description: 'Descripción', price: 'Precio' };

const emptyForm = { categoryId: '', title: '', description: '', pricingType: 'quote' as PricingType, priceText: '' };

export function ServicesStep() {
  const { draft, reload } = useWorkerOnboarding();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WorkerService | null>(null);
  const savingRef = useRef(false);

  if (!draft) return null;
  const currentDraft = draft;

  function edit(service: WorkerService) {
    if (savingRef.current) return;
    setEditingId(service.id);
    setForm({
      categoryId: service.category_id,
      title: service.title,
      description: service.description ?? '',
      pricingType: service.pricing_type,
      priceText: service.price_bob === null ? '' : String(service.price_bob),
    });
    setErrors({});
  }

  async function save() {
    if (savingRef.current) return;
    const checked = validateService(form);
    if (!checked.ok) { setErrors(checked.errors); return; }
    savingRef.current = true; setSaving(true); setFailure(null); setErrors({});
    try {
      await saveWorkerService(currentDraft.worker.id, checked.value, editingId);
      setForm(emptyForm); setEditingId(undefined);
      await reload();
    } catch (cause) {
      setFailure(workerFailureMessage(cause, 'No se pudo guardar el servicio.', 'save service'));
    } finally { savingRef.current = false; setSaving(false); }
  }

  function remove(service: WorkerService) {
    if (savingRef.current) return;
    setPendingDelete(service);
  }

  async function removeConfirmed(service: WorkerService) {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setFailure(null);
    try {
      await deleteWorkerService(currentDraft.worker.id, service.id);
      await reload();
    } catch (cause) {
      setFailure(workerFailureMessage(cause, 'No se pudo eliminar el servicio.', 'delete service'));
    } finally { savingRef.current = false; setSaving(false); }
  }

  const categoryOptions = currentDraft.categories.map((category) => ({ label: category.name, value: category.id }));
  const categoryName = (id: string) => currentDraft.categories.find((category) => category.id === id)?.name ?? 'Categoría';
  const dirty = editingId !== undefined || form.categoryId !== emptyForm.categoryId || form.title !== '' || form.description !== '' || form.pricingType !== emptyForm.pricingType || form.priceText !== '';
  const invalid = summarizeFieldErrors(errors, fieldLabels);
  return (
    <OnboardingScaffold
      step={2}
      title={workerSteps[2].title}
      description={workerSteps[2].purpose}
      onNext={() => currentDraft.services.some((service) => service.active) ? router.push('/(app)/worker-onboarding/step/3' as never) : setFailure('Agrega al menos un servicio activo antes de continuar.')}
      nextDisabled={saving}
      dirty={dirty}
    >
      {currentDraft.services.length ? (
        <View style={styles.list}>
          <Text style={styles.listTitle}>Tus servicios · {currentDraft.services.length}</Text>
          {currentDraft.services.map((service) => (
            <View key={service.id} style={styles.serviceRow}>
              <View style={styles.serviceCopy}>
                <Text style={styles.serviceTitle}>{service.title}</Text>
                <Text style={styles.meta}>{categoryName(service.category_id)} · {pricingLabels[service.pricing_type]}{service.price_bob === null ? '' : ` · Bs ${service.price_bob}`}</Text>
              </View>
              <Pressable accessibilityLabel={`Editar ${service.title}`} accessibilityRole="button" disabled={saving} onPress={() => edit(service)} style={({ pressed }) => [styles.iconButton, pressed && styles.iconPressed]}><AppIcon name="edit" size={sizing.iconSm} /></Pressable>
              <Pressable accessibilityLabel={`Eliminar ${service.title}`} accessibilityRole="button" disabled={saving} onPress={() => remove(service)} style={({ pressed }) => [styles.iconButton, pressed && styles.iconPressed]}><AppIcon name="trash" size={sizing.iconSm} color={colors.danger} /></Pressable>
            </View>
          ))}
        </View>
      ) : <Text style={styles.empty}>Aún no agregaste servicios. Crea el primero aquí.</Text>}

      <WorkerSurface title={editingId ? 'Editar servicio' : 'Nuevo servicio'}>
        {invalid.length ? <InlineFeedbackBanner items={invalid} testID="validation-summary" title="Revisa los campos marcados" tone="danger" /> : null}
        <Text style={styles.fieldLabel}>Categoría</Text>
        <InlineChoice options={categoryOptions} value={form.categoryId} onChange={(categoryId) => setForm((current) => ({ ...current, categoryId }))} />
        {errors.category ? <Text accessibilityRole="alert" style={styles.error}>{errors.category}</Text> : null}
        <FormField label="Título" maxLength={80} value={form.title} onChangeText={(title) => setForm((current) => ({ ...current, title }))} error={errors.title} placeholder="Ej. Instalación de tomacorrientes" />
        <FormField label="Descripción" multiline maxLength={500} value={form.description} onChangeText={(description) => setForm((current) => ({ ...current, description }))} error={errors.description} placeholder="Explica qué incluye este servicio." />
        <Text style={styles.fieldLabel}>Forma de cobro</Text>
        <InlineChoice
          options={(Object.keys(pricingLabels) as PricingType[]).map((value) => ({ value, label: pricingLabels[value] }))}
          value={form.pricingType}
          onChange={(pricingType) => setForm((current) => ({ ...current, pricingType, priceText: pricingType === 'quote' ? '' : current.priceText }))}
        />
        {form.pricingType !== 'quote' ? <FormField label="Precio en BOB" keyboardType="decimal-pad" value={form.priceText} onChangeText={(priceText) => setForm((current) => ({ ...current, priceText }))} error={errors.price} placeholder="150.00" /> : <Text style={styles.quoteNote}>El precio se acordará mediante una cotización. No se guardará Bs 0.</Text>}
        <AppButton label={editingId ? 'Guardar cambios' : 'Agregar servicio'} icon="plus" loading={saving} onPress={() => void save()} />
        {editingId ? <AppButton label="Cancelar edición" variant="ghost" onPress={() => { setEditingId(undefined); setForm(emptyForm); setErrors({}); }} /> : null}
      </WorkerSurface>
      {failure ? <InlineFeedbackBanner message={failure} title="Revisa este paso" tone="danger" /> : null}
      <ConfirmationDialog
        cancelLabel="Cancelar"
        confirmLabel="Eliminar"
        icon="trash"
        message={pendingDelete ? `Se eliminará “${pendingDelete.title}” de tu perfil laboral.` : ''}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { const service = pendingDelete; setPendingDelete(null); if (service) void removeConfirmed(service); }}
        testID="delete-service-dialog"
        title="¿Eliminar servicio?"
        tone="danger"
        visible={pendingDelete !== null}
      />
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  listTitle: { color: colors.navy, ...typography.label },
  serviceRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  serviceCopy: { flex: 1, gap: spacing.xs },
  serviceTitle: { color: colors.text, ...typography.bodyStrong },
  meta: { color: colors.textSecondary, ...typography.caption },
  iconButton: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  iconPressed: { backgroundColor: colors.surfaceMuted },
  empty: { color: colors.textSecondary, ...typography.body },
  fieldLabel: { color: colors.text, ...typography.label },
  error: { color: colors.danger, ...typography.caption },
  quoteNote: { color: colors.textSecondary, ...typography.caption },
});
