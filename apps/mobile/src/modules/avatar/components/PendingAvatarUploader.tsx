import { useEffect, useRef } from 'react';

import { useAuth } from '@/modules/auth/auth-context';
import { uploadAvatar } from '@/modules/avatar/avatar-service';
import { takePendingAvatar } from '@/modules/avatar/pending-avatar';

/**
 * RF-154. Uploads the photo chosen during sign-up once the account has its
 * first active session. Renders nothing; failures leave the initials fallback
 * and the user can add the photo later from Mi perfil.
 */
export function PendingAvatarUploader() {
  const { state, user, profile, reloadProfile } = useAuth();
  const attemptedFor = useRef<string | null>(null);
  const profileId = state === 'active' ? profile?.id ?? null : null;
  const email = user?.email ?? null;

  useEffect(() => {
    if (!profileId || attemptedFor.current === profileId) return;
    attemptedFor.current = profileId;
    void (async () => {
      try {
        const pending = await takePendingAvatar(email);
        if (!pending) return;
        await uploadAvatar(profileId, pending);
        await reloadProfile();
      } catch (cause) {
        if (__DEV__) console.warn('[IMP-029] deferred avatar upload failed', cause);
      }
    })();
  }, [email, profileId, reloadProfile]);

  return null;
}
