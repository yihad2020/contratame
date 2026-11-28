import { redirect } from 'next/navigation';

// Legacy paid-certification detail (superseded by ADR-001 / IMP-025).
// Worker approval is the free verification action; old deep links go there.
export default function LegacyCertificationDetailPage(): never {
  redirect('/worker-approvals');
}
