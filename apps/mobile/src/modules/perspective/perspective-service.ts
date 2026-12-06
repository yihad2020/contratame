import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';
import { normalizeEligibility } from '@/modules/perspective/perspective-model';
import type { AppPerspective, WorkerModeEligibility } from '@/modules/perspective/types';

const STORAGE_PREFIX = 'contratame.perspective.';

export async function getMyWorkerModeEligibility(): Promise<WorkerModeEligibility> {
  const { data, error } = await supabase.rpc('get_my_worker_mode_eligibility');
  if (error) throw error;
  return normalizeEligibility(data);
}

/** The stored value is only a UI preference; eligibility is re-validated server-side. */
export async function readStoredPerspective(profileId: string): Promise<AppPerspective | null> {
  const value = await AsyncStorage.getItem(STORAGE_PREFIX + profileId);
  return value === 'worker' || value === 'customer' ? value : null;
}

export async function writeStoredPerspective(profileId: string, perspective: AppPerspective) {
  await AsyncStorage.setItem(STORAGE_PREFIX + profileId, perspective);
}
