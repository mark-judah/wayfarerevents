import { shiftISO, todayISO } from '@/src/core/date';
import {
  breakageMilestones,
  claimMilestones,
  enquiryMilestones,
  eventMilestones,
} from '@/src/tenants/wayfarer/lib/milestones';

const states = (flow: { steps: { state: string }[] }) => flow.steps.map((step) => step.state);

describe('claimMilestones', () => {
  it('shows a pending claim as submitted with approval pending', () => {
    const flow = claimMilestones({
      status: 'Draft',
      displayStatus: 'Pending',
      approvalStatus: 'Draft',
      docstatus: 0,
      date: '2026-12-02',
      createdAt: '2026-12-02 14:20:00',
      claimed: 1200,
    });
    expect(states(flow)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
    expect(flow.steps[0].detail).toBe('2 Dec · 14:20');
    expect(flow.steps[1].detail).toBe('Awaiting approval');
    expect(flow.caption).toBe('Submitted · awaiting approval');
  });

  it('shows an approved unpaid claim awaiting payment', () => {
    const flow = claimMilestones({
      status: 'Submitted',
      approvalStatus: 'Approved',
      docstatus: 1,
      claimed: 1200,
      sanctioned: 1200,
      date: '2026-12-02',
    });
    expect(states(flow)).toEqual(['done', 'done', 'current', 'upcoming']);
    expect(flow.steps[2].detail).toContain('1,200');
    expect(flow.caption).toBe('Approved · awaiting payment');
  });

  it('shows a paid claim fully complete with payment details', () => {
    const flow = claimMilestones({
      status: 'Paid',
      approvalStatus: 'Approved',
      docstatus: 1,
      claimed: 1200,
      sanctioned: 1200,
      reimbursed: 1200,
      paymentDate: '2026-12-16',
      modeOfPayment: 'M-Pesa',
      paymentReference: 'SLK7H2M5Q8',
    });
    expect(states(flow)).toEqual(['done', 'done', 'done', 'done']);
    expect(flow.steps[3].detail).toBe('16 Dec · M-Pesa · SLK7H2M5Q8');
    expect(flow.caption).toBe('Paid 16 Dec');
  });

  it('stops at approval when a claim is rejected', () => {
    const flow = claimMilestones({
      status: 'Submitted',
      approvalStatus: 'Rejected',
      docstatus: 1,
      claimed: 500,
    });
    expect(states(flow)).toEqual(['done', 'failed', 'upcoming', 'upcoming']);
    expect(flow.caption).toBe('Claim rejected');
  });
});

describe('eventMilestones', () => {
  it('marks a live invoiced event as being at the event stage', () => {
    const today = todayISO();
    const flow = eventMilestones({
      status: 'Open',
      live: true,
      startDate: shiftISO(today, -1),
      endDate: shiftISO(today, 1),
      salesOrder: 'SAL-ORD-1',
      orderValue: 180000,
      invoiced: 180000,
      received: 0,
      balanceDue: 180000,
    });
    expect(states(flow)).toEqual(['done', 'done', 'done', 'current', 'done', 'upcoming']);
    expect(flow.caption).toContain('outstanding');
  });

  it('marks an upcoming ordered event at the event stage', () => {
    const today = todayISO();
    const flow = eventMilestones({
      status: 'Open',
      live: false,
      startDate: shiftISO(today, 5),
      endDate: shiftISO(today, 6),
      salesOrder: 'SAL-ORD-2',
      orderValue: 150000,
      invoiced: 0,
      received: 0,
    });
    expect(states(flow)).toEqual(['done', 'done', 'done', 'current', 'upcoming', 'upcoming']);
    expect(flow.caption).toBe('Order confirmed');
  });

  it('marks a completed fully paid event complete', () => {
    const today = todayISO();
    const flow = eventMilestones({
      status: 'Completed',
      startDate: shiftISO(today, -5),
      endDate: shiftISO(today, -4),
      salesOrder: 'SAL-ORD-3',
      orderValue: 100,
      invoiced: 100,
      received: 100,
      balanceDue: 0,
    });
    expect(states(flow)).toEqual(['done', 'done', 'done', 'done', 'done', 'done']);
    expect(flow.caption).toBe('Completed · fully paid');
  });

  it('shows cancellation as a stopped stage', () => {
    const today = todayISO();
    const flow = eventMilestones({
      status: 'Cancelled',
      startDate: shiftISO(today, 3),
      endDate: shiftISO(today, 4),
      salesOrder: 'SAL-ORD-4',
      orderValue: 100,
    });
    expect(states(flow)).toEqual(['done', 'done', 'done', 'failed', 'upcoming', 'upcoming']);
    expect(flow.caption).toBe('Event cancelled');
  });
});

describe('enquiryMilestones', () => {
  it('tracks an enquiry from open through to a created event', () => {
    const open = enquiryMilestones({ status: 'Open' });
    expect(states(open)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
    expect(open.caption).toBe('Enquiry open');

    const quoted = enquiryMilestones({
      status: 'Quotation',
      quotation: 'SAL-QTN-1',
    });
    expect(states(quoted)).toEqual(['done', 'done', 'current', 'upcoming']);
    expect(quoted.caption).toBe('Quotation prepared');

    const converted = enquiryMilestones({
      status: 'Project',
      quotation: 'SAL-QTN-1',
      salesOrder: 'SAL-ORD-1',
      project: 'PROJ-1',
    });
    expect(states(converted)).toEqual(['done', 'done', 'done', 'done']);
    expect(converted.caption).toBe('Event created');
  });
});

describe('breakageMilestones', () => {
  it('tracks internal breakage through approval to payroll deduction', () => {
    const approved = breakageMilestones({
      breakageType: 'Internal',
      status: 'Approved',
      date: '2026-12-02',
      amount: 1500,
    });
    expect(states(approved)).toEqual(['done', 'done', 'current']);
    expect(approved.caption).toBe('Approved · awaiting payroll deduction');

    const deducted = breakageMilestones({
      breakageType: 'Internal',
      status: 'Deducted',
      amount: 1500,
      deductedAmount: 1500,
      outstanding: 0,
    });
    expect(states(deducted)).toEqual(['done', 'done', 'done']);
    expect(deducted.caption).toBe('Deducted from pay');
  });

  it('tracks customer breakage through to charging on an invoice', () => {
    const charged = breakageMilestones({
      breakageType: 'Customer',
      status: 'Charged',
      salesInvoice: 'ACC-SINV-1',
    });
    expect(states(charged)).toEqual(['done', 'done', 'done']);
    expect(charged.steps[2].detail).toBe('Invoice ACC-SINV-1');
  });

  it('stops external breakage review when rejected', () => {
    const rejected = breakageMilestones({ breakageType: 'External', status: 'Rejected' });
    expect(states(rejected)).toEqual(['done', 'failed']);
    expect(rejected.caption).toBe('Rejected');
  });
});
