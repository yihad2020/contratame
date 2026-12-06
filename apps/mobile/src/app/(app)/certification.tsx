import { Redirect } from 'expo-router';

/**
 * Legacy paid-certification route (superseded by ADR-001 / IMP-025).
 * Old deep links land on the worker profile status screen, where approval
 * already represents the free worker verification.
 */
export default function LegacyCertificationRedirect() {
  return <Redirect href="/(app)/worker-onboarding/status" />;
}
