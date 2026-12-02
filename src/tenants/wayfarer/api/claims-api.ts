import { callScript } from '@/src/core/api/script-result';

export type ApproveClaimResult = {
  id: string;
  status: string | null;
  approvalStatus: string | null;
  docstatus: number;
  alreadyApproved: boolean;
};

/** Director action: sanction the full claim and submit it (posts it for payment). */
export async function approveClaim(id: string): Promise<ApproveClaimResult> {
  const payload = await callScript<ApproveClaimResult>({
    method: 'POST',
    url: '/api/method/approveClaim',
    data: { id },
  });
  return payload.data;
}
