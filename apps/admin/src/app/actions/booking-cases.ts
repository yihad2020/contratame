'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { validateModerationNotes } from '@/lib/moderation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function safeId(value: FormDataEntryValue | null) { const id=String(value??'').trim(); return /^[0-9a-f-]{36}$/i.test(id)?id:''; }
async function transition(caseId: string, status: 'under_review'|'resolved'|'dismissed', notes: string|null) {
  await requireAdmin(); if(!caseId) redirect('/booking-cases?error=Caso+inválido.');
  const supabase=await createSupabaseServerClient();
  const { error }=await supabase.rpc('transition_booking_case',{p_case_id:caseId,p_status:status,p_resolution_notes:notes});
  if(error) redirect(`/booking-cases/${caseId}?error=${encodeURIComponent('El caso cambió o no puede procesarse con esta decisión.')}`);
  revalidatePath('/booking-cases'); revalidatePath(`/booking-cases/${caseId}`);
  redirect(`/booking-cases/${caseId}?success=${encodeURIComponent(status==='under_review'?'Caso marcado en revisión.':status==='resolved'?'Caso resuelto.':'Caso desestimado.')}`);
}
export async function startBookingCaseReview(formData: FormData){await transition(safeId(formData.get('caseId')),'under_review',null);}
export async function resolveBookingCase(formData: FormData){const id=safeId(formData.get('caseId'));const checked=validateModerationNotes(formData.get('resolutionNotes'));if(!checked.ok)redirect(`/booking-cases/${id}?error=${encodeURIComponent(checked.error)}`);await transition(id,'resolved',checked.value);}
export async function dismissBookingCase(formData: FormData){const id=safeId(formData.get('caseId'));const checked=validateModerationNotes(formData.get('resolutionNotes'));if(!checked.ok)redirect(`/booking-cases/${id}?error=${encodeURIComponent(checked.error)}`);await transition(id,'dismissed',checked.value);}
