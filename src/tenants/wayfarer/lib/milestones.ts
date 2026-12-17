import type { MilestoneState, MilestoneStep } from '@/src/core/ui/MilestoneTracker';
import {
  dateOnly,
  formatDateRange,
  formatDateShort,
  formatDateTime,
  todayISO,
} from '@/src/core/date';
import { formatMoney } from './format';

export type MilestoneFlow = {
  steps: MilestoneStep[];
  caption: string;
};

function actorName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (!value.includes('@')) return value;
  const local = value.split('@')[0];
  return local || value;
}

function submittedDetail(date?: string | null, createdAt?: string | null): string | null {
  if (createdAt) {
    const createdDate = dateOnly(createdAt);
    if (!date || createdDate === dateOnly(date)) {
      return formatDateTime(createdAt);
    }
  }
  return date ? formatDateShort(date) : null;
}

export type ClaimMilestoneInput = {
  status?: string | null;
  displayStatus?: string | null;
  approvalStatus?: string | null;
  docstatus?: number | null;
  claimed?: number | null;
  sanctioned?: number | null;
  reimbursed?: number | null;
  date?: string | null;
  createdAt?: string | null;
  paymentDate?: string | null;
  paymentReference?: string | null;
  modeOfPayment?: string | null;
  approvedBy?: string | null;
};

/** Expense claim flow: Submitted → Approved → Awaiting payment → Paid. */
export function claimMilestones(input: ClaimMilestoneInput): MilestoneFlow {
  const statusText = String(input.displayStatus ?? input.status ?? '').trim();
  const status = statusText.toLowerCase();
  const approval = String(input.approvalStatus ?? '').trim().toLowerCase();
  const docstatus = input.docstatus ?? 0;
  const claimed = input.claimed ?? 0;
  const sanctioned = input.sanctioned ?? 0;
  const reimbursed = input.reimbursed ?? 0;
  const cancelled = docstatus === 2 || status === 'cancelled' || status === 'canceled';
  const rejected = !cancelled && (approval === 'rejected' || status === 'rejected');
  const targetAmount = sanctioned > 0 ? sanctioned : claimed;
  const paid =
    !cancelled &&
    !rejected &&
    (status === 'paid' ||
      (docstatus === 1 && reimbursed > 0 && reimbursed >= targetAmount - 0.01));
  const approved =
    !cancelled &&
    !rejected &&
    (paid ||
      docstatus === 1 ||
      status === 'awaiting payment' ||
      status === 'unpaid' ||
      status === 'submitted' ||
      (approval === 'approved' && docstatus === 1));

  const approver = actorName(input.approvedBy);
  const payAmount = formatMoney(sanctioned > 0 ? sanctioned : claimed);
  const paidDetail = paid
    ? [
        input.paymentDate ? formatDateShort(input.paymentDate) : null,
        input.modeOfPayment || null,
        input.paymentReference || null,
      ]
        .filter(Boolean)
        .join(' · ') || (reimbursed > 0 ? `Reimbursed ${formatMoney(reimbursed)}` : 'Payment recorded')
    : null;

  const steps: MilestoneStep[] = [
    {
      key: 'submitted',
      label: 'Submitted',
      detail: submittedDetail(input.date, input.createdAt),
      state: 'done',
    },
    {
      key: 'approved',
      label: 'Approved',
      detail: rejected
        ? 'Rejected'
        : cancelled
          ? 'Claim cancelled'
          : approved
            ? approver ?? 'Approval recorded'
            : 'Awaiting approval',
      state: rejected || cancelled ? 'failed' : approved ? 'done' : 'current',
    },
    {
      key: 'awaiting',
      label: 'Awaiting payment',
      detail: !rejected && !cancelled && (approved || paid) ? `Sanctioned ${payAmount}` : null,
      state: rejected || cancelled ? 'upcoming' : paid ? 'done' : approved ? 'current' : 'upcoming',
    },
    {
      key: 'paid',
      label: 'Paid',
      detail: paidDetail,
      state: paid ? 'done' : 'upcoming',
    },
  ];

  const caption = cancelled
    ? 'Claim cancelled'
    : rejected
      ? 'Claim rejected'
      : paid
        ? input.paymentDate
          ? `Paid ${formatDateShort(input.paymentDate)}`
          : 'Paid'
        : approved
          ? 'Approved · awaiting payment'
          : 'Submitted · awaiting approval';

  return { steps, caption };
}

export type EventMilestoneInput = {
  status: string;
  live?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  enquiry?: string | null;
  quotation?: string | null;
  salesOrder?: string | null;
  orderValue?: number | null;
  invoiced?: number | null;
  received?: number | null;
  balanceDue?: number | null;
};

/** Event lifecycle: Enquiry → Quotation → Sales order → Event → Invoiced → Paid. */
export function eventMilestones(input: EventMilestoneInput): MilestoneFlow {
  const status = String(input.status ?? '').trim();
  const lower = status.toLowerCase();
  const cancelled = lower === 'cancelled' || lower === 'canceled';
  const today = todayISO();
  const orderValue = input.orderValue ?? 0;
  const invoiced = input.invoiced ?? 0;
  const received = input.received ?? 0;
  const balanceDue = input.balanceDue ?? Math.max(0, invoiced - received);
  const endPassed = Boolean(input.endDate && input.endDate < today);
  const completed = !cancelled && (lower === 'completed' || endPassed);
  const live = !cancelled && input.live === true;
  // An event that is already running or completed was confirmed even when its
  // quotation/order records are not linked on the project.
  const orderDone = Boolean(input.salesOrder) || orderValue > 0 || live || completed;
  const quotationDone = Boolean(input.quotation) || orderDone;
  const invoiceDone = invoiced > 0;
  const paidDone = invoiceDone && balanceDue <= 0.5;
  const achieved = [true, quotationDone, orderDone, completed, invoiceDone, paidDone];
  const labels = ['Enquiry', 'Quotation', 'Sales order', 'Event', 'Invoiced', 'Paid'];

  const firstPending = achieved.findIndex((done) => !done);
  let states: MilestoneState[];
  if (cancelled) {
    const failIndex = firstPending === -1 ? achieved.length - 1 : firstPending;
    states = achieved.map((done, index) =>
      index < failIndex ? 'done' : index === failIndex ? 'failed' : 'upcoming',
    );
  } else if (firstPending === -1) {
    states = achieved.map(() => 'done');
  } else {
    states = achieved.map((done, index) => {
      if (index < firstPending) return 'done';
      if (index === firstPending) return 'current';
      return done ? 'done' : 'upcoming';
    });
  }

  const details: (string | null)[] = [
    input.enquiry ? `Ref ${input.enquiry}` : 'Direct event',
    input.quotation
      ? `Ref ${input.quotation}`
      : quotationDone
        ? 'Quotation accepted'
        : 'Awaiting quotation',
    input.salesOrder
      ? `Ref ${input.salesOrder}`
      : orderValue > 0
        ? `Order ${formatMoney(orderValue)}`
        : orderDone
          ? 'Event confirmed'
          : 'Awaiting sales order',
    cancelled
      ? 'Event cancelled'
      : live
        ? 'Happening now'
        : completed
          ? 'Completed'
          : input.startDate || input.endDate
            ? formatDateRange(input.startDate, input.endDate)
            : 'Awaiting schedule',
    invoiceDone ? `${formatMoney(invoiced)} invoiced` : 'Not invoiced yet',
    paidDone
      ? `Received ${formatMoney(received)}`
      : invoiceDone && balanceDue > 0.5
        ? `${formatMoney(balanceDue)} outstanding`
        : 'Awaiting payment',
  ];

  const steps: MilestoneStep[] = labels.map((label, index) => ({
    key: label.toLowerCase().replace(/\s+/g, '-'),
    label,
    detail: states[index] === 'upcoming' ? null : details[index],
    state: states[index],
  }));

  const caption = cancelled
    ? 'Event cancelled'
    : invoiceDone && balanceDue > 0.5
      ? `${formatMoney(balanceDue)} outstanding`
      : live
        ? 'Event in progress'
        : completed && paidDone
          ? 'Completed · fully paid'
          : completed
            ? 'Event completed'
            : paidDone
              ? 'Fully paid'
              : orderDone
                ? 'Order confirmed'
                : quotationDone
                  ? 'Quotation raised'
                  : 'Enquiry open';

  return { steps, caption };
}

export type EnquiryMilestoneInput = {
  status: string;
  quotation?: string | null;
  salesOrder?: string | null;
  project?: string | null;
  createdAt?: string | null;
};

/** Enquiry lifecycle: Enquiry → Quotation → Sales order → Event. */
export function enquiryMilestones(input: EnquiryMilestoneInput): MilestoneFlow {
  const status = String(input.status ?? '').trim();
  const lower = status.toLowerCase();
  const lost = lower.includes('lost') || lower.includes('cancel') || lower.includes('reject');
  const projectDone = Boolean(input.project);
  const orderDone =
    Boolean(input.salesOrder) || projectDone || lower.includes('order');
  const quotationDone =
    Boolean(input.quotation) || orderDone || lower.includes('quot') || projectDone;
  const achieved = [true, quotationDone, orderDone, projectDone];
  const labels = ['Enquiry', 'Quotation', 'Sales order', 'Event'];
  const firstPending = achieved.findIndex((done) => !done);
  let states: MilestoneState[];
  if (lost) {
    const failIndex = firstPending === -1 ? achieved.length - 1 : firstPending;
    states = achieved.map((done, index) =>
      index < failIndex ? 'done' : index === failIndex ? 'failed' : 'upcoming',
    );
  } else if (firstPending === -1) {
    states = achieved.map(() => 'done');
  } else {
    states = achieved.map((done, index) =>
      index < firstPending ? 'done' : index === firstPending ? 'current' : done ? 'done' : 'upcoming',
    );
  }
  const details: (string | null)[] = [
    input.createdAt ? formatDateTime(input.createdAt) : 'Enquiry recorded',
    input.quotation
      ? `Ref ${input.quotation}`
      : quotationDone
        ? 'Quotation prepared'
        : 'Awaiting quotation',
    input.salesOrder
      ? `Ref ${input.salesOrder}`
      : orderDone
        ? 'Order raised'
        : 'Awaiting sales order',
    input.project
      ? `Event ${input.project}`
      : projectDone
        ? 'Event created'
        : 'Awaiting event conversion',
  ];
  const steps: MilestoneStep[] = labels.map((label, index) => ({
    key: label.toLowerCase().replace(/\s+/g, '-'),
    label,
    detail: states[index] === 'upcoming' ? null : details[index],
    state: states[index],
  }));
  const caption = lost
    ? status || 'Enquiry closed'
    : projectDone
      ? 'Event created'
      : orderDone
        ? 'Sales order raised'
        : quotationDone
          ? 'Quotation prepared'
          : 'Enquiry open';
  return { steps, caption };
}

export type BreakageMilestoneInput = {
  breakageType: string;
  status: string;
  date?: string | null;
  salesInvoice?: string | null;
  deductedAmount?: number | null;
  outstanding?: number | null;
  approvedBy?: string | null;
  amount?: number | null;
};

/** Breakage flow, depending on who is responsible for the cost. */
export function breakageMilestones(input: BreakageMilestoneInput): MilestoneFlow {
  const type = input.breakageType || 'Internal';
  const status = input.status || 'Pending';
  const recordedDetail = input.date ? formatDateShort(input.date) : null;
  const approver = actorName(input.approvedBy);
  const rejected = status === 'Rejected';

  if (type === 'Customer') {
    const charged = status === 'Charged' || Boolean(input.salesInvoice);
    const approved = charged || status === 'Approved';
    const steps: MilestoneStep[] = [
      { key: 'recorded', label: 'Recorded', detail: recordedDetail, state: 'done' },
      {
        key: 'approved',
        label: 'Approved',
        detail: rejected ? 'Rejected' : approved ? approver ?? 'Approval recorded' : 'Awaiting approval',
        state: rejected ? 'failed' : approved ? 'done' : 'current',
      },
      {
        key: 'charged',
        label: 'Charged',
        detail: charged
          ? input.salesInvoice
            ? `Invoice ${input.salesInvoice}`
            : 'Charged to customer'
          : approved
            ? 'Ready to charge'
            : null,
        state: charged ? 'done' : rejected ? 'upcoming' : approved ? 'current' : 'upcoming',
      },
    ];
    const caption = rejected
      ? 'Rejected'
      : charged
        ? input.salesInvoice
          ? `Charged · ${input.salesInvoice}`
          : 'Charged to customer'
        : approved
          ? 'Approved · ready to charge'
          : 'Submitted · awaiting approval';
    return { steps, caption };
  }

  if (type === 'External') {
    const reviewed = status === 'Approved' || rejected;
    const steps: MilestoneStep[] = [
      { key: 'recorded', label: 'Recorded', detail: recordedDetail, state: 'done' },
      {
        key: 'reviewed',
        label: 'Reviewed',
        detail: rejected ? 'Rejected' : reviewed ? approver ?? 'Approved' : 'Awaiting review',
        state: rejected ? 'failed' : reviewed ? 'done' : 'current',
      },
    ];
    const caption = rejected ? 'Rejected' : reviewed ? 'Approved' : 'Submitted · awaiting review';
    return { steps, caption };
  }

  const partial = status === 'Partially Deducted';
  const deductedAmount = input.deductedAmount ?? 0;
  const outstanding = input.outstanding ?? 0;
  const deducted =
    status === 'Deducted' || (!partial && deductedAmount > 0 && outstanding <= 0.5);
  const approved = deducted || partial || status === 'Approved' || deductedAmount > 0;
  const steps: MilestoneStep[] = [
    { key: 'recorded', label: 'Recorded', detail: recordedDetail, state: 'done' },
    {
      key: 'approved',
      label: 'Approved',
      detail: rejected ? 'Rejected' : approved ? approver ?? 'Approval recorded' : 'Awaiting approval',
      state: rejected ? 'failed' : approved ? 'done' : 'current',
    },
    {
      key: 'deducted',
      label: 'Deducted',
      detail: deducted
        ? `Deducted ${formatMoney(deductedAmount || input.amount || 0)}`
        : partial
          ? `Deducted ${formatMoney(deductedAmount)} · ${formatMoney(outstanding)} left`
          : approved
            ? 'Next payroll'
            : null,
      state: deducted ? 'done' : rejected ? 'upcoming' : approved ? 'current' : 'upcoming',
    },
  ];
  const caption = rejected
    ? 'Rejected'
    : deducted
      ? 'Deducted from pay'
      : partial
        ? 'Partially deducted'
        : approved
          ? 'Approved · awaiting payroll deduction'
          : 'Submitted · awaiting approval';
  return { steps, caption };
}
