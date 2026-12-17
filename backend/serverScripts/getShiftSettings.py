MANAGER_ROLES = (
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
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)


def has_role(names):
    if user == "Administrator":
        return True
    for row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if row.get("role") in names:
            return True
    return False


def is_team_leader():
    employee = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if not employee or employee.get("employment_type") != "Casual":
        return False
    rows = frappe.get_all(
        "Event Crew Member",
        filters={
            "parenttype": "Project",
            "employee": employee.get("name"),
            "is_team_leader": 1,
        },
        fields=["name"],
        limit_page_length=1,
    )
    return bool(rows)


def format_time_value(raw):
    value = str(raw or "")
    parts = value.split(":")
    if len(parts) >= 2:
        try:
            return str(int(parts[0])).zfill(2) + ":" + str(int(parts[1])).zfill(2)
        except Exception:
            pass
    return value[:5]


def shift_payload(name):
    row = frappe.db.get_value(
        "Shift Type", name, ["start_time", "end_time"], as_dict=True
    )
    if not row:
        return {"name": name, "startTime": None, "endTime": None}
    return {
        "name": name,
        "startTime": format_time_value(row.get("start_time")),
        "endTime": format_time_value(row.get("end_time")),
    }


can_edit = has_role(MANAGER_ROLES) or is_team_leader()

frappe.flags.result = {
    "ok": True,
    "data": {
        "shifts": [shift_payload("Day"), shift_payload("Night")],
        "canEdit": can_edit,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
