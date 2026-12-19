import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { formatDateShort } from '@/src/core/date';
import type { PaymentLedgerEntry } from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';

/** Full details for one line of the money-in / money-out payment ledger. */
export function PaymentDetailDialog({
  payment,
  onClose,
}: {
  payment: PaymentLedgerEntry | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      visible={!!payment}
      onClose={onClose}
      closeButton
      align="left"
      title={payment ? payment.category : 'Payment'}
      subtitle={
        payment
          ? `${formatMoney(payment.amount)} · ${payment.direction === 'In' ? 'Money in' : 'Money out'}`
          : undefined
      }
      actions={
        <Button label="Close" size="sm" variant="outline" onPress={onClose} />
      }
    >
      {payment ? (
        <DialogList>
          <DialogRow label="Amount" value={formatMoney(payment.amount)} />
          <DialogRow
            label="Direction"
            value={payment.direction === 'In' ? 'Money in (received)' : 'Money out (paid)'}
          />
          <DialogRow
            label="Date"
            value={payment.date ? formatDateShort(payment.date) : undefined}
          />
          <DialogRow label="Category" value={payment.category} />
          <DialogRow
            label="Paid to / from"
            value={
              [payment.partyName, payment.party && payment.party !== payment.partyName ? payment.party : null]
                .filter(Boolean)
                .join(' · ') || undefined
            }
          />
          <DialogRow label="Mode" value={payment.mode ?? undefined} />
          <DialogRow label="Reference" value={payment.reference ?? undefined} />
          <DialogRow label="Document" value={payment.document ?? payment.id} />
          <DialogRow
            label="Event"
            value={payment.eventName ?? payment.event ?? undefined}
          />
          <DialogRow label="Cost centre" value={payment.costCenter ?? undefined} />
          <DialogRow
            label="Source"
            value={
              payment.source === 'journal_entry'
                ? 'Crew wages journal'
                : payment.source === 'payment_entry'
                  ? 'Payment entry'
                  : payment.source
            }
          />
          <DialogRow label="Remarks" value={payment.remarks ?? undefined} />
        </DialogList>
      ) : null}
    </Dialog>
  );
}
