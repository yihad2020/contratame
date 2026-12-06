export type AppPerspective = 'customer' | 'worker';

export type WorkerModeEligibility = {
  isEligible: boolean;
  workerId: string | null;
};
