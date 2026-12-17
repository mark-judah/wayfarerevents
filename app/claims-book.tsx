import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { ClaimsScreen } from '@/src/tenants/wayfarer/features/claims/ClaimsScreen';
import { canApproveClaims } from '@/src/tenants/wayfarer/navigation';

function ClaimsBookRoute() {
  return <ClaimsScreen back />;
}

export default requireRole(canApproveClaims, serverScreen('Claims', ClaimsBookRoute));
