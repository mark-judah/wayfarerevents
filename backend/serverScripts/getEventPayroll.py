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
    frappe.throw("Not permitted.")

event_id = (frappe.form_dict.get("event") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")

project = frappe.db.get_value(
    "Project",
    event_id,
    [
        "name",
        "project_name",
        "status",
        "company",
        "cost_center",
        "expected_start_date",
        "expected_end_date",
        "custom_crew_total",
    ],
    as_dict=True,
)
if not project:
    frappe.throw("Event not found.")

payroll_rows = frappe.get_all(
    "Payroll Entry",
    filters={"project": event_id, "docstatus": 1},
    fields=["name", "status", "posting_date", "start_date", "end_date", "docstatus"],
    order_by="creation desc",
    limit_page_length=1,
)
payroll_entry = payroll_rows[0] if payroll_rows else None

slips = []
slip_names = []
if payroll_entry:
    slip_rows = frappe.get_all(
        "Salary Slip",
        filters={"payroll_entry": payroll_entry.get("name"), "docstatus": ["<", 2]},
        fields=[
            "name",
            "employee",
            "employee_name",
            "start_date",
            "end_date",
            "gross_pay",
            "total_deduction",
            "net_pay",
            "status",
            "docstatus",
        ],
        order_by="employee asc",
        limit_page_length=200,
    )
    for row in slip_rows:
        slip_names.append(row.get("name"))
    breakages_by_slip = {}
    if slip_names:
        details = frappe.get_all(
            "Salary Detail",
            filters={
                "parent": ["in", slip_names],
                "parenttype": "Salary Slip",
                "salary_component": "Breakages",
            },
            fields=["parent", "amount"],
            limit_page_length=500,
        )
        for detail in details:
            parent = detail.get("parent")
            breakages_by_slip[parent] = breakages_by_slip.get(parent, 0) + frappe.utils.flt(
                detail.get("amount")
            )
    for row in slip_rows:
        slips.append(
            {
                "name": row.get("name"),
                "employee": row.get("employee"),
                "employeeName": row.get("employee_name"),
                "startDate": str(row.get("start_date")) if row.get("start_date") else None,
                "endDate": str(row.get("end_date")) if row.get("end_date") else None,
                "grossPay": frappe.utils.flt(row.get("gross_pay")),
                "totalDeduction": frappe.utils.flt(row.get("total_deduction")),
                "breakages": frappe.utils.flt(breakages_by_slip.get(row.get("name"))),
                "netPay": frappe.utils.flt(row.get("net_pay")),
                "status": row.get("status"),
                "docstatus": frappe.utils.cint(row.get("docstatus")),
            }
        )

payable_account = "Casual Wages Payable - WCL"
owed_map = {}
if frappe.db.exists("Account", payable_account):
    gl_rows = frappe.get_all(
        "GL Entry",
        filters={
            "account": payable_account,
            "project": event_id,
            "party_type": "Employee",
            "is_cancelled": 0,
        },
        fields=["party", "debit", "credit"],
        limit_page_length=5000,
    )
    for gl in gl_rows:
        party = gl.get("party")
        if not party:
            continue
        owed = owed_map.get(party, 0) + frappe.utils.flt(gl.get("credit")) - frappe.utils.flt(
            gl.get("debit")
        )
        owed_map[party] = owed

owed = []
owed_employee_ids = []
for employee in owed_map:
    if owed_map.get(employee) > 0.005:
        owed_employee_ids.append(employee)
if owed_employee_ids:
    employees = frappe.get_all(
        "Employee",
        filters={"name": ["in", owed_employee_ids]},
        fields=["name", "employee_name"],
        limit_page_length=500,
    )
    employee_names = {}
    for row in employees:
        employee_names[row.get("name")] = row.get("employee_name") or row.get("name")
    for employee in owed_employee_ids:
        owed.append(
            {
                "employee": employee,
                "name": employee_names.get(employee) or employee,
                "amount": owed_map.get(employee),
            }
        )

start_text = str(project.get("expected_start_date")) if project.get("expected_start_date") else None
end_text = str(project.get("expected_end_date")) if project.get("expected_end_date") else None
today = frappe.utils.today()
run_block_reason = None
if not start_text or not end_text:
    run_block_reason = "Set the event start and end dates before running payroll."
elif end_text > today:
    run_block_reason = "Run payroll after the event has ended."
elif payroll_entry:
    run_block_reason = "Payroll already ran for this event (" + payroll_entry.get("name") + ")."
elif not frappe.db.exists("DocType", "Breakage"):
    run_block_reason = "The Breakage doctype is not installed."
else:
    attendance_rows = frappe.get_all(
        "Attendance",
        filters={"custom_project": event_id, "docstatus": 1},
        fields=["name"],
        limit_page_length=1,
    )
    if not attendance_rows:
        run_block_reason = "Mark crew attendance first: pay comes from the days each casual attended."

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": {
            "id": project.get("name"),
            "name": project.get("project_name") or project.get("name"),
            "status": project.get("status"),
            "startDate": start_text,
            "endDate": end_text,
            "costCenter": project.get("cost_center"),
        },
        "payrollEntry": {
            "id": payroll_entry.get("name"),
            "status": payroll_entry.get("status"),
            "postingDate": str(payroll_entry.get("posting_date"))
            if payroll_entry.get("posting_date")
            else None,
            "startDate": str(payroll_entry.get("start_date"))
            if payroll_entry.get("start_date")
            else None,
            "endDate": str(payroll_entry.get("end_date"))
            if payroll_entry.get("end_date")
            else None,
        }
        if payroll_entry
        else None,
        "slips": slips,
        "owed": owed,
        "canRun": run_block_reason is None,
        "runBlockReason": run_block_reason,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
