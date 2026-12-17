ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
)

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

allowed = user == "Administrator"
if not allowed:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if role_row.get("role") in ALLOWED_ROLES:
            allowed = True
if not allowed:
    frappe.throw("Only the Project Manager can run crew payroll.")

event_id = (frappe.form_dict.get("event") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")
if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

project = frappe.get_doc("Project", event_id)
start_text = str(project.get("expected_start_date")) if project.get("expected_start_date") else None
end_text = str(project.get("expected_end_date")) if project.get("expected_end_date") else None
if not start_text or not end_text:
    frappe.throw("Set the event start and end dates before running payroll.")
if end_text > frappe.utils.today():
    frappe.throw("Run payroll after the event has ended.")

existing = frappe.get_all(
    "Payroll Entry",
    filters={"project": event_id, "docstatus": 1},
    fields=["name"],
    limit_page_length=1,
)
if existing:
    frappe.throw("Payroll has already been run for this event: " + existing[0].get("name"))

attendance_rows = frappe.db.sql(
    """
SELECT employee,
       SUM(CASE WHEN status = 'Present' THEN 1 WHEN status = 'Half Day' THEN 0.5 ELSE 0 END) AS days
FROM `tabAttendance`
WHERE custom_project = %(event)s AND docstatus = 1
GROUP BY employee
""",
    {"event": event_id},
    as_dict=True,
)
days_by_employee = {}
for row in attendance_rows:
    employee_id = row.get("employee")
    if employee_id:
        days_by_employee[employee_id] = frappe.utils.flt(row.get("days"))
if not days_by_employee:
    frappe.throw("Mark crew attendance first: pay comes from the days each casual attended.")

crew = project.get("custom_event_crew") or []
to_pay = []
for row in crew:
    employee_id = row.get("employee")
    days = days_by_employee.get(employee_id, 0)
    if days <= 0:
        continue
    rate = frappe.utils.flt(row.get("rate"))
    if rate <= 0:
        frappe.throw(
            "Every crew row needs a Rate per Day. Set the rate for "
            + str(row.get("employee_name") or employee_id)
            + "."
        )
    to_pay.append(
        {
            "employee": employee_id,
            "employee_name": row.get("employee_name") or employee_id,
            "rate": rate,
            "days": days,
            "gross": days * rate,
        }
    )
if not to_pay:
    frappe.throw("No crew has attendance days to pay for this event.")

company = project.get("company") or "Warefarer Company Limited"
cost_center = project.get("cost_center")
payable_account = "Casual Wages Payable - WCL"
payment_account = "M-Pesa - WCL"
salary_structure = "Casual Daily Wage"
if not frappe.db.exists("Salary Structure", salary_structure):
    frappe.throw("The Salary Structure Casual Daily Wage is not configured.")
if not frappe.db.exists("Account", payable_account):
    frappe.throw("The Casual Wages Payable account is not configured.")

assignments_created = 0
for item in to_pay:
    employee_id = item.get("employee")
    rate = item.get("rate")
    current = frappe.get_all(
        "Salary Structure Assignment",
        filters={
            "employee": employee_id,
            "docstatus": 1,
            "from_date": ["<=", start_text],
        },
        fields=["name", "base", "from_date"],
        order_by="from_date desc",
        limit_page_length=1,
    )
    if current and frappe.utils.flt(current[0].get("base")) == rate:
        continue
    if current and str(current[0].get("from_date")) == start_text:
        frappe.throw(
            str(item.get("employee_name"))
            + " already has a different day rate from "
            + start_text
            + ". Fix their Salary Structure Assignment."
        )
    assignment = frappe.get_doc(
        {
            "doctype": "Salary Structure Assignment",
            "employee": employee_id,
            "salary_structure": salary_structure,
            "company": company,
            "from_date": start_text,
            "base": rate,
            "currency": "KES",
            "payroll_payable_account": payable_account,
        }
    )
    assignment.flags.ignore_permissions = True
    assignment.insert()
    if frappe.utils.cint(assignment.docstatus) == 0:
        assignment.submit()
    assignments_created = assignments_created + 1

# Breakages: approved internal breakages are applied through Additional Salary
# against the Breakages Salary Component on this payroll run.
breakage_plan = []
additional_salary_names = []
for item in to_pay:
    employee_id = item.get("employee")
    breakages = frappe.get_all(
        "Breakage",
        filters={
            "employee": employee_id,
            "breakage_type": "Internal",
            "status": ["in", ["Approved", "Partially Deducted"]],
        },
        fields=["name", "amount", "deducted_amount"],
        order_by="breakage_date asc, creation asc",
        limit_page_length=100,
    )
    outstanding_total = 0
    for row in breakages:
        outstanding = frappe.utils.flt(row.get("amount")) - frappe.utils.flt(row.get("deducted_amount"))
        if outstanding > 0.005:
            outstanding_total = outstanding_total + outstanding
    if outstanding_total <= 0:
        continue
    deductible = min(outstanding_total, max(0, item.get("gross", 0)))
    if deductible <= 0.005:
        continue
    additional = frappe.get_doc(
        {
            "doctype": "Additional Salary",
            "naming_series": "HR-ADS-.YY.-.MM.-",
            "employee": employee_id,
            "company": company,
            "salary_component": "Breakages",
            "type": "Deduction",
            "currency": "KES",
            "amount": deductible,
            "payroll_date": end_text,
            "from_date": start_text,
            "to_date": end_text,
            "overwrite_salary_structure_amount": 1,
        }
    )
    additional.flags.ignore_permissions = True
    additional.insert()
    if frappe.utils.cint(additional.docstatus) == 0:
        additional.submit()
    additional_salary_names.append(additional.name)
    remaining = deductible
    for row in breakages:
        if remaining <= 0.005:
            break
        outstanding = frappe.utils.flt(row.get("amount")) - frappe.utils.flt(row.get("deducted_amount"))
        if outstanding <= 0.005:
            continue
        applied = min(outstanding, remaining)
        breakage_plan.append(
            {
                "breakage": row.get("name"),
                "employee": employee_id,
                "amount": applied,
            }
        )
        remaining = remaining - applied

employees_rows = []
for item in to_pay:
    employees_rows.append(
        {
            "employee": item.get("employee"),
            "employee_name": item.get("employee_name"),
        }
    )

payroll_entry = frappe.get_doc(
    {
        "doctype": "Payroll Entry",
        "company": company,
        "posting_date": end_text,
        "payroll_frequency": "Weekly",
        "start_date": start_text,
        "end_date": end_text,
        "cost_center": cost_center,
        "project": event_id,
        "payroll_payable_account": payable_account,
        "payment_account": payment_account,
        "currency": "KES",
        "exchange_rate": 1,
        "validate_attendance": 0,
        "employees": employees_rows,
    }
)
payroll_entry.flags.ignore_permissions = True
payroll_entry.insert()
payroll_entry.submit()

payroll_entry = frappe.get_doc("Payroll Entry", payroll_entry.name)
if payroll_entry.get("status") == "Queued":
    frappe.throw("Payroll slips are being created in the background. Try again shortly.")
slip_rows = frappe.get_all(
    "Salary Slip",
    filters={"payroll_entry": payroll_entry.name, "docstatus": ["<", 2]},
    fields=["name", "employee", "docstatus"],
)
if not slip_rows:
    frappe.throw("Salary slips were not created for this payroll run.")

payroll_entry.flags.ignore_permissions = True
try:
    payroll_entry.submit_salary_slips()
except Exception as exc:
    frappe.throw("Salary slips could not be submitted: " + str(exc)[:200])

slip_rows = frappe.get_all(
    "Salary Slip",
    filters={"payroll_entry": payroll_entry.name, "docstatus": ["<", 2]},
    fields=[
        "name",
        "employee",
        "employee_name",
        "gross_pay",
        "total_deduction",
        "net_pay",
        "status",
        "docstatus",
    ],
)
submitted_by_employee = {}
slips_data = []
total_gross = 0
total_net = 0
total_breakages = 0
for row in slip_rows:
    docstatus = frappe.utils.cint(row.get("docstatus"))
    if docstatus == 1:
        submitted_by_employee[row.get("employee")] = row.get("name")
    gross = frappe.utils.flt(row.get("gross_pay"))
    net = frappe.utils.flt(row.get("net_pay"))
    total_gross = total_gross + gross
    total_net = total_net + net
    slips_data.append(
        {
            "name": row.get("name"),
            "employee": row.get("employee"),
            "employeeName": row.get("employee_name"),
            "grossPay": gross,
            "totalDeduction": frappe.utils.flt(row.get("total_deduction")),
            "netPay": net,
            "status": row.get("status"),
            "docstatus": docstatus,
        }
    )

breakages_deducted = 0
for plan in breakage_plan:
    employee_id = plan.get("employee")
    slip_name = submitted_by_employee.get(employee_id)
    if not slip_name:
        continue
    if not frappe.db.exists("Breakage", plan.get("breakage")):
        continue
    doc = frappe.get_doc("Breakage", plan.get("breakage"))
    amount = frappe.utils.flt(doc.get("amount"))
    new_deducted = frappe.utils.flt(doc.get("deducted_amount")) + plan.get("amount")
    if new_deducted > amount:
        new_deducted = amount
    doc.deducted_amount = new_deducted
    if new_deducted >= amount - 0.005:
        doc.status = "Deducted"
    else:
        doc.status = "Partially Deducted"
    doc.salary_slip = slip_name
    doc.payroll_entry = payroll_entry.name
    doc.flags.ignore_permissions = True
    doc.save()
    breakages_deducted = breakages_deducted + plan.get("amount")

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": event_id,
        "payrollEntry": payroll_entry.name,
        "assignmentsCreated": assignments_created,
        "additionalSalary": additional_salary_names,
        "slips": slips_data,
        "totalGross": total_gross,
        "totalNet": total_net,
        "breakagesDeducted": breakages_deducted,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
