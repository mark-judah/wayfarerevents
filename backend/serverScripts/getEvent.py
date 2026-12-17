event_id = (frappe.form_dict.get("id") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")

rows = frappe.db.sql("""
SELECT
  p.name, p.project_name, p.customer, p.status, p.custom_venue,
  p.custom_event_contact, p.custom_event_contact_phone,
  p.custom_max_casuals, p.custom_max_days,
  p.expected_start_date, p.expected_end_date,
  p.custom_crew_total, p.total_expense_claim,
  p.event_enquiry, p.sales_order, p.cost_center, p.company,
  ee.guests, ee.event_type, ee.customer_name AS enquiry_customer
FROM `tabProject` p
LEFT JOIN `tabEvent Enquiry` ee ON ee.name = p.event_enquiry
WHERE p.name = %(id)s
""", {"id": event_id}, as_dict=True)
if not rows:
    frappe.throw("Event not found.")
event = rows[0]

sales_rows = frappe.db.sql("""
SELECT
  COALESCE(SUM(order_value), 0) AS order_value,
  COALESCE(SUM(invoiced), 0) AS invoiced,
  COALESCE(SUM(received), 0) AS received
FROM (
  SELECT SUM(so.base_grand_total) AS order_value, 0 AS invoiced, 0 AS received
  FROM `tabSales Order` so
  WHERE so.docstatus = 1 AND so.project = %(id)s
  UNION ALL
  SELECT 0 AS order_value, SUM(si.base_grand_total) AS invoiced,
         SUM(si.base_grand_total - si.outstanding_amount) AS received
  FROM `tabSales Invoice` si
  WHERE si.docstatus = 1 AND si.project = %(id)s
) x
""", {"id": event_id}, as_dict=True)
sales = sales_rows[0] if sales_rows else {}

profit_rows = frappe.db.sql("""
SELECT
  COALESCE(SUM(CASE WHEN a.root_type = 'Income' THEN g.credit - g.debit ELSE 0 END), 0) AS revenue,
  COALESCE(SUM(CASE WHEN g.account = 'Casual Labour - WCL' THEN g.debit - g.credit ELSE 0 END), 0) AS crew_wages,
  COALESCE(SUM(CASE WHEN g.account = 'Event Fuel - WCL' THEN g.debit - g.credit ELSE 0 END), 0) AS fuel,
  COALESCE(SUM(CASE WHEN g.account = 'Event Transport - WCL' THEN g.debit - g.credit ELSE 0 END), 0) AS transport,
  COALESCE(SUM(CASE WHEN g.account = 'Event Meals - WCL' THEN g.debit - g.credit ELSE 0 END), 0) AS meals,
  COALESCE(SUM(CASE WHEN a.root_type = 'Expense' AND g.account NOT IN ('Casual Labour - WCL', 'Event Fuel - WCL', 'Event Transport - WCL', 'Event Meals - WCL') THEN g.debit - g.credit ELSE 0 END), 0) AS other_costs,
  COALESCE(SUM(CASE WHEN a.root_type = 'Expense' THEN g.debit - g.credit ELSE 0 END), 0) AS total_costs,
  COALESCE(SUM(CASE WHEN a.root_type IN ('Income', 'Expense') THEN g.credit - g.debit ELSE 0 END), 0) AS profit
FROM `tabGL Entry` g
JOIN `tabAccount` a ON a.name = g.account
WHERE g.is_cancelled = 0 AND g.project = %(id)s
""", {"id": event_id}, as_dict=True)
profit = profit_rows[0] if profit_rows else {}

crew_meta = frappe.get_meta("Event Crew Member")
has_leader_field = False
for field in crew_meta.fields:
    if field.fieldname == "is_team_leader":
        has_leader_field = True
crew_sql = "SELECT employee, employee_name, role, days, rate, amount"
if has_leader_field:
    crew_sql = crew_sql + ", is_team_leader"
crew_sql = (
    crew_sql
    + " FROM `tabEvent Crew Member`"
    + " WHERE parent = %(id)s AND parenttype = 'Project' ORDER BY idx"
)
crew = frappe.db.sql(crew_sql, {"id": event_id}, as_dict=True)

claims = frappe.db.sql("""
SELECT name, employee, employee_name, status, approval_status, posting_date, creation,
       expense_approver, total_claimed_amount, total_sanctioned_amount,
       total_amount_reimbursed, docstatus, custom_shift, custom_attendance
FROM `tabExpense Claim`
WHERE project = %(id)s
ORDER BY posting_date DESC, name DESC
LIMIT 100
""", {"id": event_id}, as_dict=True)

attendance_rows = frappe.db.sql("""
SELECT employee,
       SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_days,
       SUM(CASE WHEN status = 'Half Day' THEN 1 ELSE 0 END) AS half_days,
       SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent_days
FROM `tabAttendance`
WHERE custom_project = %(id)s AND docstatus = 1
GROUP BY employee
""", {"id": event_id}, as_dict=True)

attendance_by_employee = {}
attendance_data = []
for row in attendance_rows:
    present_days = (
        frappe.utils.flt(row.get("present_days"))
        + frappe.utils.flt(row.get("half_days")) * 0.5
    )
    item = {
        "employee": row.get("employee"),
        "presentDays": present_days,
        "absentDays": frappe.utils.cint(row.get("absent_days")),
    }
    attendance_by_employee[row.get("employee")] = item
    attendance_data.append(item)

crew_employee_info = {}
crew_employee_ids = []
for row in crew:
    employee = row.get("employee")
    if employee and employee not in crew_employee_ids:
        crew_employee_ids.append(employee)
if crew_employee_ids:
    employee_rows = frappe.get_all(
        "Employee",
        filters={"name": ["in", crew_employee_ids]},
        fields=["name", "employment_type", "image", "user_id"],
        limit_page_length=0,
    )
    for item in employee_rows:
        crew_employee_info[item.get("name")] = item

crew_data = []
for row in crew:
    employee = row.get("employee")
    attendance = attendance_by_employee.get(employee) or {}
    info = crew_employee_info.get(employee) or {}
    photo = info.get("image") or None
    crew_data.append({
        "employee": employee,
        "name": row.get("employee_name"),
        "role": row.get("role"),
        "employmentType": info.get("employment_type") or "Casual",
        "photo": photo,
        "hasPhoto": bool(photo),
        "hasAccount": bool(info.get("user_id")),
        "isTeamLeader": bool(row.get("is_team_leader")) if has_leader_field else False,
        "days": frappe.utils.flt(row.get("days")),
        "rate": frappe.utils.flt(row.get("rate")),
        "amount": frappe.utils.flt(row.get("amount")),
        "presentDays": frappe.utils.flt(attendance.get("presentDays")),
        "absentDays": frappe.utils.cint(attendance.get("absentDays")),
    })

claim_names = [row.get("name") for row in claims]
payments_by_claim = {}
if claim_names:
    refs = frappe.get_all(
        "Payment Entry Reference",
        filters={
            "reference_doctype": "Expense Claim",
            "reference_name": ["in", claim_names],
        },
        fields=["reference_name", "parent"],
    )
    parent_names = []
    for ref in refs:
        parent = ref.get("parent")
        if parent and parent not in parent_names:
            parent_names.append(parent)
    entry_by_name = {}
    if parent_names:
        entries = frappe.get_all(
            "Payment Entry",
            filters={"name": ["in", parent_names], "docstatus": 1},
            fields=["name", "posting_date", "reference_no", "paid_amount", "mode_of_payment"],
        )
        for entry in entries:
            entry_by_name[entry.get("name")] = entry
    for ref in refs:
        entry = entry_by_name.get(ref.get("parent"))
        if entry:
            payments_by_claim[ref.get("reference_name")] = entry

claim_data = []
claims_total = 0
for row in claims:
    docstatus = frappe.utils.cint(row.get("docstatus"))
    if docstatus == 0:
        claim_status = "Pending"
    elif docstatus == 2:
        claim_status = "Cancelled"
    elif row.get("status") == "Paid":
        claim_status = "Paid"
    else:
        claim_status = "Awaiting payment"

    claimed = frappe.utils.flt(row.get("total_claimed_amount"))
    sanctioned = frappe.utils.flt(row.get("total_sanctioned_amount"))
    if docstatus != 2:
        claims_total = claims_total + claimed

    payment_info = payments_by_claim.get(row.get("name"), {})
    approver_id = row.get("expense_approver")
    approver_name = None
    if approver_id:
        approver_name = frappe.get_fullname(approver_id) or approver_id
    claim_data.append({
        "id": row.get("name"),
        "employee": row.get("employee"),
        "employeeName": row.get("employee_name"),
        "status": claim_status,
        "approvalStatus": row.get("approval_status"),
        "date": str(row.get("posting_date")) if row.get("posting_date") else None,
        "createdAt": str(row.get("creation")) if row.get("creation") else None,
        "approvedBy": approver_name,
        "claimed": claimed,
        "sanctioned": sanctioned,
        "reimbursed": frappe.utils.flt(row.get("total_amount_reimbursed")),
        "docstatus": docstatus,
        "shift": row.get("custom_shift"),
        "attendance": row.get("custom_attendance"),
        "paymentDate": str(payment_info.get("posting_date"))
        if payment_info.get("posting_date")
        else None,
        "paymentReference": payment_info.get("reference_no"),
        "paymentEntry": payment_info.get("name"),
        "modeOfPayment": payment_info.get("mode_of_payment"),
    })

start_text = str(event.get("expected_start_date")) if event.get("expected_start_date") else None
end_text = str(event.get("expected_end_date")) if event.get("expected_end_date") else None
today = frappe.utils.today()
live = bool(
    event.get("status") == "Open"
    and start_text
    and end_text
    and start_text <= today
    and end_text >= today
)

revenue = frappe.utils.flt(profit.get("revenue"))
total_costs = frappe.utils.flt(profit.get("total_costs"))
event_profit = frappe.utils.flt(profit.get("profit"))
margin = round(event_profit * 100 / revenue, 1) if revenue else None
invoiced = frappe.utils.flt(sales.get("invoiced"))
received = frappe.utils.flt(sales.get("received"))

guests = None
if event.get("guests") is not None:
    guests = int(event.get("guests") or 0)

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": {
            "id": event.get("name"),
            "name": event.get("project_name"),
            "customer": event.get("customer"),
            "venue": event.get("custom_venue"),
            "contact": event.get("custom_event_contact"),
            "contactPhone": event.get("custom_event_contact_phone"),
            "maxCasuals": frappe.utils.cint(event.get("custom_max_casuals")),
            "maxDays": frappe.utils.cint(event.get("custom_max_days")),
            "startDate": start_text,
            "endDate": end_text,
            "status": event.get("status"),
            "live": live,
            "guests": guests,
            "eventType": event.get("event_type"),
            "costCenter": event.get("cost_center"),
            "company": event.get("company"),
            "enquiry": event.get("event_enquiry"),
            "salesOrder": event.get("sales_order"),
        },
        "money": {
            "orderValue": frappe.utils.flt(sales.get("order_value")),
            "invoiced": invoiced,
            "received": received,
            "balanceDue": invoiced - received,
            "revenue": revenue,
            "crewWages": frappe.utils.flt(profit.get("crew_wages")),
            "fuel": frappe.utils.flt(profit.get("fuel")),
            "transport": frappe.utils.flt(profit.get("transport")),
            "meals": frappe.utils.flt(profit.get("meals")),
            "otherCosts": frappe.utils.flt(profit.get("other_costs")),
            "totalCosts": total_costs,
            "claimsTotal": claims_total,
            "profit": event_profit,
            "margin": margin,
        },
        "crew": crew_data,
        "attendance": attendance_data,
        "claims": claim_data,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
