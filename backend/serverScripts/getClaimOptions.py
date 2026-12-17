employee = frappe.db.get_value(
    "Employee",
    {"user_id": frappe.session.user},
    ["name", "employee_name", "company", "status", "employment_type"],
    as_dict=True,
)
if not employee:
    frappe.throw("No Employee record is linked to this account.")

crew = frappe.get_all(
    "Event Crew Member",
    filters={"parenttype": "Project", "employee": employee.get("name")},
    fields=["parent"],
)
project_ids = []
for row in crew:
    parent = row.get("parent")
    if parent and parent not in project_ids:
        project_ids.append(parent)

projects = []
if project_ids:
    project_meta = frappe.get_meta("Project")
    project_present = {}
    for field in project_meta.fields:
        project_present[field.fieldname] = 1
    project_fields = ["name"]
    for candidate in (
        "project_name",
        "status",
        "expected_start_date",
        "expected_end_date",
    ):
        if candidate in project_present:
            project_fields.append(candidate)
    projects = frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=project_fields,
        order_by="expected_start_date desc",
    )

project_options = []
for project in projects:
    project_options.append(
        {
            "id": project.get("name"),
            "name": project.get("project_name") or project.get("name"),
            "status": project.get("status"),
            "startDate": str(project.get("expected_start_date"))
            if project.get("expected_start_date")
            else None,
            "endDate": str(project.get("expected_end_date"))
            if project.get("expected_end_date")
            else None,
        }
    )

type_meta = frappe.get_meta("Expense Claim Type")
has_attendance_flag = False
for field in type_meta.fields:
    if field.fieldname == "requires_attendance":
        has_attendance_flag = True

expense_types = frappe.get_all(
    "Expense Claim Type",
    fields=["name"],
    order_by="name asc",
    limit_page_length=100,
)
attendance_expense_types = []
if has_attendance_flag:
    flagged = frappe.get_all(
        "Expense Claim Type",
        filters={"requires_attendance": 1},
        fields=["name"],
        order_by="name asc",
        limit_page_length=100,
    )
    for row in flagged:
        attendance_expense_types.append(row.get("name"))
else:
    for row in expense_types:
        if row.get("name") in ("Food", "Meals"):
            attendance_expense_types.append(row.get("name"))

frappe.flags.result = {
    "ok": True,
    "data": {
        "employee": {
            "id": employee.get("name"),
            "name": employee.get("employee_name") or employee.get("name"),
            "company": employee.get("company"),
        },
        "projects": project_options,
        "expenseTypes": [row.get("name") for row in expense_types],
        "attendanceExpenseTypes": attendance_expense_types,
        "shifts": ["Day", "Night", "Both"],
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
