ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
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
    frappe.throw("Only a Project Manager or Security Supervisor can plan vehicles.")

if not frappe.db.exists("DocType", "Vehicle Plan"):
    frappe.throw("Vehicle planning is not configured on this site.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


vehicle = clean("vehicle", 140)
if not vehicle:
    frappe.throw("Choose the vehicle.")
if not frappe.db.exists("Vehicle", vehicle):
    frappe.throw("Vehicle not found.")

project = clean("project", 140)
if project and not frappe.db.exists("Project", project):
    frappe.throw("Event not found.")

date_raw = clean("plan_date", 20)
try:
    plan_date = str(frappe.utils.getdate(date_raw)) if date_raw else frappe.utils.today()
except Exception:
    frappe.throw("Enter a valid plan date.")

driver_name = clean("driver_name", 140)
destination = clean("destination", 200)
purpose = clean("purpose", 200)
if purpose and frappe.db.exists("DocType", "Vehicle Plan Purpose"):
    if not frappe.db.exists("Vehicle Plan Purpose", purpose):
        frappe.throw("Choose a valid purpose.")
notes = clean("notes", 500)
if not driver_name and not destination and not purpose:
    frappe.throw("Add a driver, destination or purpose for this plan.")

doc = frappe.get_doc(
    {
        "doctype": "Vehicle Plan",
        "naming_series": "VP-.YYYY.-.#####",
        "plan_date": plan_date,
        "vehicle": vehicle,
        "project": project or None,
        "driver_name": driver_name or None,
        "destination": destination or None,
        "purpose": purpose or None,
        "notes": notes or None,
        "status": "Planned",
    }
)
doc.flags.ignore_permissions = True
doc.insert()

plate = frappe.db.get_value("Vehicle", vehicle, "license_plate") or vehicle
project_name = frappe.db.get_value("Project", project, "project_name") if project else None
frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "date": plan_date,
        "vehicle": vehicle,
        "plate": plate,
        "project": project or None,
        "projectName": project_name,
        "driverName": driver_name or None,
        "destination": destination or None,
        "purpose": purpose or None,
        "notes": notes or None,
        "status": doc.status,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
