import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import {
  normalizeCategoryParam,
  normalizeRelated,
  supportCategoryOptions,
  supportFailureMessage,
  textLength,
  validateSupportDraft,
} from '@/modules/support/support-model';
import { createSupportTicket } from '@/modules/support/support-service';
import type { SupportCategory } from '@/modules/support/types';

type Params = { category?: string | string[]; relatedType?: string | string[]; relatedId?: string | string[] };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** RF-160/RF-161: support form with a closed category list. */
export function SupportTicketFormScreen({ params }: { params: Params }) {
  const related = normalizeRelated(first(params.relatedType), first(params.relatedId));
  const [category, setCategory] = useState<SupportCategory | null>(normalizeCategoryParam(params.category));
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'category' | 'subject' | 'description', string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  async function submit() {
    if (busyRef.current) return;
    const checked = validateSupportDraft({ category, subject, description, relatedType: related.relatedType, relatedId: related.relatedId });
    if (!checked.ok) { setErrors(checked.errors); return; }
    busyRef.current = true;
    setBusy(true);
    setErrors({});
    setFailure(null);
    try {
      const ticket = await createSupportTicket(checked.value);
      router.replace({ pathname: '/(app)/support/[ticketId]', params: { ticketId: ticket.ticket_id, created: '1' } } as never);
    } catch (cause) {
      setFailure(supportFailureMessage(cause));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="SOPORTE" title="Hablar con soporte" subtitle="Cuéntanos qué pasó. Te responderemos en Mis consultas." />}>
      <View style={styles.section}>
        <Text style={styles.label}>Categoría</Text>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {supportCategoryOptions.map((option) => {
            const checked = category === option.value;
            return (
              <Pressable
                accessibilityHint={option.hint}
                accessibilityLabel={option.label}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                key={option.value}
                onPress={() => { setCategory(option.value); setErrors((current) => ({ ...current, category: undefined })); }}
                style={[styles.option, checked && styles.optionChecked]}
              >
                <Text style={[styles.optionLabel, checked && styles.optionLabelChecked]}>{option.label}</Text>
                <Text style={styles.optionHint}>{option.hint}</Text>
              </Pressable>
            );
          })}
        </View>
        {errors.category ? <ErrorMessage>{errors.category}</ErrorMessage> : null}
      </View>
      {related.relatedType ? <Text style={styles.hint}>Esta consulta quedará vinculada al elemento desde el que la abriste.</Text> : null}
      <FormField error={errors.subject} helperText={`${textLength(subject)}/120`} label="Asunto" maxLength={120} onChangeText={(value) => { setSubject(value); setErrors((current) => ({ ...current, subject: undefined })); }} value={subject} />
      <FormField error={errors.description} helperText={`${textLength(description)}/2.000 · mínimo 20`} label="Descripción" multiline onChangeText={(value) => { setDescription(value); setErrors((current) => ({ ...current, description: undefined })); }} placeholder="Qué pasó, cuándo y con quién." value={description} />
      <Text style={styles.hint}>No incluyas contraseñas, códigos ni datos bancarios. Si hay un riesgo inmediato, contacta a las autoridades.</Text>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <AppButton icon="send" label="Enviar consulta" loading={busy} onPress={() => void submit()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  section: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  options: { gap: spacing.sm },
  option: { minHeight: 48, gap: spacing.xxs, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md },
  optionChecked: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionLabel: { color: colors.text, ...typography.bodyStrong },
  optionLabelChecked: { color: colors.primary },
  optionHint: { color: colors.textSecondary, ...typography.caption },
  hint: { color: colors.textSecondary, ...typography.caption },
});
