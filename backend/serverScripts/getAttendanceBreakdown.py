ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "HR Manager",
)

user = frappe.session.user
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
    frappe.throw("Only the Project Manager, Director or HR can view attendance breakdowns.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


today = frappe.utils.getdate(frappe.utils.today())
default_from = str(frappe.utils.getdate(frappe.utils.today()).replace(day=1))
from_raw = clean("from_date", 20) or default_from
to_raw = clean("to_date", 20) or str(today)
try:
    from_date = str(frappe.utils.getdate(from_raw))
    to_date = str(frappe.utils.getdate(to_raw))
except Exception:
    frappe.throw("Enter valid from and to dates.")
if from_date > to_date:
    frappe.throw("The from date cannot be after the to date.")
if frappe.utils.date_diff(to_date, from_date) > 366:
    frappe.throw("Choose a date range of one year or less.")

event_filter = clean("event", 140)
category = clean("category", 20) or "all"
if category not in ("all", "casual", "permanent"):
    frappe.throw("Unknown attendance category.")
shift_filter = clean("shift", 20) or "all"
if shift_filter not in ("all", "Day", "Night"):
    frappe.throw("Unknown shift filter.")

where_parts = [
    "a.docstatus = 1",
    "a.attendance_date BETWEEN %(from_date)s AND %(to_date)s",
    "a.custom_project IS NOT NULL",
    "a.custom_project != ''",
]
params = {"from_date": from_date, "to_date": to_date}
if event_filter:
    where_parts.append("a.custom_project = %(event)s")
    params["event"] = event_filter
category_expr = "COALESCE(NULLIF(e.employment_type, ''), 'Casual')"
if category == "casual":
    where_parts.append(category_expr + " = 'Casual'")
elif category == "permanent":
    where_parts.append(category_expr + " != 'Casual'")
shift_expr = "COALESCE(NULLIF(a.shift, ''), 'Day')"
if shift_filter in ("Day", "Night"):
    where_parts.append(shift_expr + " = %(shift_filter)s")
    params["shift_filter"] = shift_filter

sql = (
    "SELECT a.custom_project AS project, "
    + category_expr
    + " AS employment_type, "
    + shift_expr
    + " AS shift_name, a.status AS status, COUNT(*) AS cnt "
    + "FROM `tabAttendance` a "
    + "LEFT JOIN `tabEmployee` e ON e.name = a.employee "
    + "WHERE "
    + " AND ".join(where_parts)
    + " GROUP BY a.custom_project, "
    + category_expr
    + ", "
    + shift_expr
    + ", a.status"
)
rows = frappe.db.sql(sql, params, as_dict=True)

detail_sql = (
    "SELECT a.name AS attendance, a.employee AS employee, "
    "a.employee_name AS attendance_name, e.employee_name AS employee_name, "
    "a.attendance_date AS attendance_date, a.status AS status, "
    + shift_expr
    + " AS shift_name, "
    + category_expr
    + " AS employment_type, a.custom_project AS project "
    + "FROM `tabAttendance` a "
    + "LEFT JOIN `tabEmployee` e ON e.name = a.employee "
    + "WHERE "
    + " AND ".join(where_parts)
    + " ORDER BY a.custom_project ASC, a.attendance_date ASC, e.employee_name ASC"
)
detail_rows = frappe.db.sql(detail_sql, params, as_dict=True)
people_by_event = {}
for row in detail_rows:
    project = row.get("project")
    if not project:
        continue
    if project not in people_by_event:
        people_by_event[project] = []
    people_by_event[project].append(
        {
            "id": row.get("attendance"),
            "employee": row.get("employee"),
            "name": row.get("employee_name")
            or row.get("attendance_name")
            or row.get("employee"),
            "date": str(row.get("attendance_date")) if row.get("attendance_date") else None,
            "status": row.get("status"),
            "shift": row.get("shift_name") or "Day",
            "employmentType": row.get("employment_type") or "Casual",
        }
    )


def empty_counts():
    return {"present": 0, "half": 0, "absent": 0, "total": 0}


def add_status(bucket, status, count):
    if status == "Present":
        bucket["present"] = bucket["present"] + count
    elif status == "Half Day":
        bucket["half"] = bucket["half"] + count
    elif status == "Absent":
        bucket["absent"] = bucket["absent"] + count
    else:
        return
    bucket["total"] = bucket["total"] + count


overall = empty_counts()
by_category = {"casual": empty_counts(), "permanent": empty_counts()}
by_shift = {"day": empty_counts(), "night": empty_counts()}
by_event = {}
event_order = []

for row in rows:
    project = row.get("project")
    employment_type = row.get("employment_type") or "Casual"
    shift_name = row.get("shift_name") or "Day"
    status = row.get("status")
    count = frappe.utils.cint(row.get("cnt"))
    if not project or count <= 0:
        continue
    add_status(overall, status, count)
    cat_key = "permanent" if employment_type != "Casual" else "casual"
    add_status(by_category[cat_key], status, count)
    shift_key = "night" if shift_name == "Night" else "day"
    add_status(by_shift[shift_key], status, count)
    if project not in by_event:
        event_order.append(project)
        by_event[project] = {
            "summary": empty_counts(),
            "casual": empty_counts(),
            "permanent": empty_counts(),
            "day": empty_counts(),
            "night": empty_counts(),
        }
    bucket = by_event[project]
    add_status(bucket["summary"], status, count)
    add_status(bucket[cat_key], status, count)
    add_status(bucket[shift_key], status, count)

project_rows = []
if event_order:
    project_rows = frappe.get_all(
        "Project",
        filters={"name": ["in", event_order]},
        fields=["name", "project_name", "status", "expected_start_date", "expected_end_date"],
        limit_page_length=200,
    )
project_map = {}
for project in project_rows:
    project_map[project.get("name")] = project

by_event_list = []
for project_id in event_order:
    project = project_map.get(project_id) or {}
    bucket = by_event[project_id]
    by_event_list.append(
        {
            "event": {
                "id": project_id,
                "name": project.get("project_name") or project_id,
                "status": project.get("status"),
                "startDate": str(project.get("expected_start_date"))
                if project.get("expected_start_date")
                else None,
                "endDate": str(project.get("expected_end_date"))
                if project.get("expected_end_date")
                else None,
            },
            "summary": bucket["summary"],
            "casual": bucket["casual"],
            "permanent": bucket["permanent"],
            "day": bucket["day"],
            "night": bucket["night"],
            "people": people_by_event.get(project_id) or [],
        }
    )
by_event_list.sort(key=lambda item: item.get("event", {}).get("name") or "")

frappe.flags.result = {
    "ok": True,
    "data": {
        "fromDate": from_date,
        "toDate": to_date,
        "filters": {
            "event": event_filter or "all",
            "category": category,
            "shift": shift_filter,
        },
        "overall": overall,
        "byCategory": [
            {"key": "casual", "label": "Casual", **by_category["casual"]},
            {"key": "permanent", "label": "Permanent", **by_category["permanent"]},
        ],
        "byShift": [
            {"key": "day", "label": "Day", **by_shift["day"]},
            {"key": "night", "label": "Night", **by_shift["night"]},
        ],
        "byEvent": by_event_list,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
