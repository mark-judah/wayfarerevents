import { employmentTypeLabel } from '@/src/tenants/wayfarer/lib/people-rules';
import { StatusChip } from './StatusChip';

/** The person's employment type label (Casual or Permanent). */
export function EmploymentChip({ employmentType }: { employmentType?: string | null }) {
  const label = employmentTypeLabel(employmentType);
  return <StatusChip label={label} tone={label === 'Permanent' ? 'success' : 'info'} dot={false} />;
}

export function TeamLeaderChip() {
  return <StatusChip label="Team Leader" tone="warn" dot={false} />;
}

export function NoPhotoChip() {
  return <StatusChip label="No photo" tone="danger" dot={false} />;
}
