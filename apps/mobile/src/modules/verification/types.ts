/**
 * Free worker verification (ADR-001 / IMP-025).
 * A worker is verified when the account is active and the worker profile is
 * administratively approved. Verification has no price and no expiration.
 */
export type PublicWorkerVerification = {
  worker_id: string;
  is_verified: boolean;
};
