MANAGER_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Event Manager",
    "Wayfarer Event Manager",
    "HR Manager",
    "HR User",
)
VALID_SHIFTS = ("Day", "Night", "Both")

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


def to_bool(value):
    if value is True:
        return True
    if value in (1, "1", "true", "True", "yes"):
        return True
    return False


event_id = (frappe.form_dict.get("event") or "").strip()
employee_id = (frappe.form_dict.get("employee") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")
if not employee_id:
    frappe.throw("Choose a person.")

if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

is_manager = has_role(MANAGER_ROLES)
if not is_manager:
    manager_only_fields = ("days", "rate", "role", "is_team_leader")
    for field_name in manager_only_fields:
        if field_name in frappe.form_dict:
            frappe.throw("Only a Project Manager can change pay, role or team leader.")
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if (
        not caller
        or caller.get("employment_type") != "Casual"
        or not frappe.db.exists(
            "Event Crew Member",
            {
                "parent": event_id,
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    ):
        frappe.throw("Only the Project Manager or this event's team leader can update the shift.")

project = frappe.get_doc("Project", event_id)
target = None
for row in project.get("custom_event_crew") or []:
    if row.get("employee") == employee_id:
        target = row

if not target:
    frappe.throw("That person is not on this event's team.")

if "days" in frappe.form_dict and frappe.form_dict.get("days") not in (None, ""):
    days = frappe.utils.flt(frappe.form_dict.get("days"))
    if days < 0:
        frappe.throw("Days cannot be negative.")
    target.days = days

if "rate" in frappe.form_dict and frappe.form_dict.get("rate") not in (None, ""):
    rate = frappe.utils.flt(frappe.form_dict.get("rate"))
    if rate < 0:
        frappe.throw("Rate cannot be negative.")
    target.rate = rate

if "role" in frappe.form_dict:
    role = (frappe.form_dict.get("role") or "").strip()
    if len(role) > 80:
        role = role[:80]
    target.role = role or None

if "shift" in frappe.form_dict:
    shift = (frappe.form_dict.get("shift") or "").strip()
    if shift not in VALID_SHIFTS:
        frappe.throw("Choose Day, Night or Both for the shift.")
    target.shift = shift

if "is_team_leader" in frappe.form_dict:
    leader = to_bool(frappe.form_dict.get("is_team_leader"))
    if leader:
        for row in project.get("custom_event_crew") or []:
            row.is_team_leader = 1 if row.get("employee") == employee_id else 0
    else:
        target.is_team_leader = 0

target.amount = frappe.utils.flt(target.days) * frappe.utils.flt(target.rate)
total = 0
for row in project.get("custom_event_crew") or []:
    total = total + frappe.utils.flt(row.get("amount"))
project.custom_crew_total = total
project.flags.ignore_permissions = True
project.flags.ignore_mandatory = True
project.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": event_id,
        "employee": employee_id,
        "days": frappe.utils.flt(target.get("days")),
        "rate": frappe.utils.flt(target.get("rate")),
        "amount": frappe.utils.flt(target.get("amount")),
        "role": target.get("role"),
        "shift": target.get("shift") or "Day",
        "isTeamLeader": bool(target.get("is_team_leader")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
