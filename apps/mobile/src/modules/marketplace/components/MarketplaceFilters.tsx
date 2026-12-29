import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { FormField } from '@/components/ui/FormField';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { MarketplaceFilterDraft, MarketplaceSort } from '@/modules/marketplace/types';
import type { PricingType } from '@/modules/worker/types';
import { weekdayLabels } from '@/modules/worker/types';

type FiltersProps = {
  draft: MarketplaceFilterDraft;
  errors: Record<string, string>;
  busy: boolean;
  visible: boolean;
  onChange(next: MarketplaceFilterDraft): void;
  onApply(): void;
  onClear(): void;
  onClose(): void;
};

export function MarketplaceFilters({ draft, errors, busy, visible, onChange, onApply, onClear, onClose }: FiltersProps) {
  const { width, height } = useWindowDimensions();
  const compact = width < 430;
  const centered = width >= 700;
  const set = <K extends keyof MarketplaceFilterDraft>(key: K, value: MarketplaceFilterDraft[K]) => onChange({ ...draft, [key]: value });
  const pricingOptions: { label: string; value: '' | PricingType }[] = [
    { label: 'Todos', value: '' }, { label: 'Hora', value: 'hourly' }, { label: 'Día', value: 'daily' },
    { label: 'Fijo', value: 'fixed' }, { label: 'Cotización', value: 'quote' },
  ];
  const sortOptions: { label: string; value: MarketplaceSort; disabled?: boolean }[] = [
    { label: 'Recomendados', value: 'default' },
    { label: 'Distancia', value: 'distance', disabled: !draft.location },
    { label: 'Experiencia', value: 'experience_desc' },
    { label: 'Precio', value: 'price_asc', disabled: !['hourly', 'daily', 'fixed'].includes(draft.pricingType) },
  ];
  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <KeyboardAvoidingView behavior="padding" style={[styles.overlay, centered && styles.overlayCentered]}>
        <Pressable accessibilityLabel="Cerrar filtros" accessibilityRole="button" onPress={onClose} style={styles.backdrop} />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            centered && styles.sheetCentered,
            { maxHeight: centered ? Math.min(height * 0.86, 760) : height * 0.9 },
          ]}
        >
          {!centered ? <View style={styles.handle} /> : null}
          <View style={styles.header}>
            <View style={styles.headerIcon}><AppIcon name="filter" color={colors.primary} size={sizing.iconMd} /></View>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Filtrar trabajadores</Text>
              <Text style={styles.subtitle}>Ajusta la búsqueda según lo que necesitas.</Text>
            </View>
            <Pressable accessibilityLabel="Cerrar" accessibilityRole="button" hitSlop={8} onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <AppIcon name="close" color={colors.textSecondary} size={sizing.iconMd} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="marketplace-filters-scroll">
            <FilterSection icon="location" label="Zona">
              <View style={[styles.fieldsRow, compact && styles.fieldsColumn]}>
                <View style={styles.field}><FormField label="Ciudad" value={draft.city} onChangeText={(value) => set('city', value)} error={errors.city} placeholder="Santa Cruz de la Sierra" /></View>
                <View style={styles.field}><FormField label="Departamento" value={draft.department} onChangeText={(value) => set('department', value)} error={errors.department} placeholder="Santa Cruz" /></View>
              </View>
              {draft.location ? <FormField keyboardType="number-pad" label="Radio máximo opcional (km)" value={draft.radiusKm} onChangeText={(value) => set('radiusKm', value)} error={errors.radius} helperText="Vacío usa el radio de atención del trabajador. Máximo 50 km." /> : null}
            </FilterSection>

            <FilterSection icon="payment" label="Precio">
              <FilterGroup label="Modalidad" options={pricingOptions} value={draft.pricingType} onChange={(value) => set('pricingType', value)} />
              <View style={[styles.fieldsRow, compact && styles.fieldsColumn]}>
                <View style={styles.field}><FormField keyboardType="decimal-pad" label="Precio mínimo" value={draft.minPriceText} onChangeText={(value) => set('minPriceText', value)} error={errors.minPrice} placeholder="Bs" /></View>
                <View style={styles.field}><FormField keyboardType="decimal-pad" label="Precio máximo" value={draft.maxPriceText} onChangeText={(value) => set('maxPriceText', value)} error={errors.maxPrice} placeholder="Bs" /></View>
              </View>
            </FilterSection>

            <FilterSection icon="briefcase" label="Experiencia y disponibilidad">
              <FormField keyboardType="number-pad" label="Experiencia mínima" value={draft.minYearsText} onChangeText={(value) => set('minYearsText', value)} error={errors.experience} placeholder="Años" />
              <FilterGroup
                label="Día disponible"
                options={[{ label: 'Cualquier día', value: '' }, ...weekdayLabels.map((label, day) => ({ label, value: String(day) }))]}
                value={draft.availabilityDay}
                onChange={(value) => set('availabilityDay', value)}
              />
              {errors.availability ? <Text style={styles.error}>{errors.availability}</Text> : null}
            </FilterSection>

            <FilterSection icon="filter" label="Orden de resultados">
              <FilterGroup label="Mostrar primero" options={sortOptions} value={draft.sort} onChange={(value) => set('sort', value)} />
              {errors.sort ? <Text style={styles.error}>{errors.sort}</Text> : null}
            </FilterSection>
          </ScrollView>

          <View style={[styles.actions, compact && styles.actionsCompact]}>
            <View style={styles.action}><AppButton label="Limpiar" icon="refresh" variant="ghost" disabled={busy} onPress={onClear} /></View>
            <View style={styles.actionPrimary}><AppButton label="Ver resultados" icon="search" loading={busy} onPress={onApply} /></View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function FilterSection({ icon, label, children }: { icon: AppIconName; label: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}><AppIcon name={icon} color={colors.primary} size={sizing.iconSm} /></View>
        <Text style={styles.sectionTitle}>{label}</Text>
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function FilterGroup<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: { label: string; value: T; disabled?: boolean }[];
  value: T;
  onChange(value: T): void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: option.disabled }}
              disabled={option.disabled}
              key={String(option.value)}
              onPress={() => onChange(option.value)}
              style={[styles.chip, selected && styles.chipSelected, option.disabled && styles.chipDisabled]}
            >
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 34, 55, 0.48)' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  overlayCentered: { justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  sheet: {
    width: '100%',
    // Lets the sheet give way to the keyboard so its actions stay visible.
    flexShrink: 1,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  sheetCentered: { maxWidth: sizing.screenMaxWidth, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.border },
  handle: { width: 42, height: 4, alignSelf: 'center', marginTop: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.borderStrong },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.primarySoft },
  headerCopy: { flex: 1, gap: spacing.xxs },
  title: { color: colors.navy, ...typography.title },
  subtitle: { color: colors.textSecondary, ...typography.caption },
  close: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.surfaceMuted },
  pressed: { opacity: 0.7 },
  content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xl },
  section: { gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.primarySoft },
  sectionTitle: { flex: 1, color: colors.navy, ...typography.bodyStrong },
  sectionBody: { gap: spacing.lg },
  fieldsRow: { flexDirection: 'row', gap: spacing.md },
  fieldsColumn: { flexDirection: 'column' },
  field: { flex: 1 },
  group: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: sizing.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipDisabled: { opacity: 0.4 },
  chipLabel: { color: colors.textSecondary, ...typography.label },
  chipLabelSelected: { color: colors.primary },
  error: { color: colors.danger, ...typography.caption },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  actionsCompact: { paddingBottom: spacing.xl },
  action: { flex: 1 },
  actionPrimary: { flex: 1.4 },
});
