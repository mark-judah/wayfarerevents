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


if not has_role(MANAGER_ROLES) and not is_team_leader():
    frappe.throw("Only the Project Manager or a Team Leader can change shift times.")


def parse_time(raw, label):
    value = (raw or "").strip()
    parts = value.split(":")
    if len(parts) < 2 or len(parts) > 3:
        frappe.throw("Enter " + label + " as HH:MM (24-hour time).")
    try:
        hour = int(parts[0])
        minute = int(parts[1])
    except Exception:
        frappe.throw("Enter " + label + " as HH:MM (24-hour time).")
    if hour < 0 or hour > 23 or minute < 0 or minute > 59:
        frappe.throw("Enter " + label + " as HH:MM (24-hour time).")
    if len(parts) == 2:
        return {
            "hour": hour,
            "minute": minute,
            "sql": str(hour).zfill(2) + ":" + str(minute).zfill(2) + ":00",
        }
    second = int(parts[2] or 0)
    return {
        "hour": hour,
        "minute": minute,
        "sql": str(hour).zfill(2) + ":" + str(minute).zfill(2) + ":" + str(second).zfill(2),
    }


def to_minutes(hour, minute):
    return hour * 60 + minute


def interval(start_min, end_min):
    end = end_min
    if end <= start_min:
        end = end + 24 * 60
    return {"start": start_min, "end": end}


day_start_raw = frappe.form_dict.get("day_start")
day_end_raw = frappe.form_dict.get("day_end")
night_start_raw = frappe.form_dict.get("night_start")
night_end_raw = frappe.form_dict.get("night_end")

day_start = parse_time(day_start_raw, "Day start")
day_end = parse_time(day_end_raw, "Day end")
night_start = parse_time(night_start_raw, "Night start")
night_end = parse_time(night_end_raw, "Night end")

day_start_min = to_minutes(day_start.get("hour"), day_start.get("minute"))
day_end_min = to_minutes(day_end.get("hour"), day_end.get("minute"))
night_start_min = to_minutes(night_start.get("hour"), night_start.get("minute"))
night_end_min = to_minutes(night_end.get("hour"), night_end.get("minute"))

if day_end_min <= day_start_min:
    frappe.throw("Day shift must end after it starts.")
if night_end_min == night_start_min:
    frappe.throw("Night shift cannot be 24 hours long.")

simple_day = interval(day_start_min, day_end_min)
simple_night = interval(night_start_min, night_end_min)
if simple_day.get("end") > simple_night.get("start") and simple_day.get("start") < simple_night.get("end"):
    frappe.throw("Day and Night shifts cannot overlap. Adjust the times so they meet or leave a gap.")

updates = [
    {"name": "Day", "start_time": day_start.get("sql"), "end_time": day_end.get("sql")},
    {"name": "Night", "start_time": night_start.get("sql"), "end_time": night_end.get("sql")},
]
for item in updates:
    name = item.get("name")
    if frappe.db.exists("Shift Type", name):
        doc = frappe.get_doc("Shift Type", name)
    else:
        doc = frappe.new_doc("Shift Type")
        doc.name = name
    doc.start_time = item.get("start_time")
    doc.end_time = item.get("end_time")
    doc.flags.ignore_permissions = True
    if doc.is_new():
        doc.insert()
    else:
        doc.save()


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
    return {
        "name": name,
        "startTime": format_time_value(row.get("start_time")),
        "endTime": format_time_value(row.get("end_time")),
    }


frappe.flags.result = {
    "ok": True,
    "data": {
        "shifts": [shift_payload("Day"), shift_payload("Night")],
        "canEdit": True,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
