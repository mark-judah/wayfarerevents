ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
    "Wayfarer Finance",
    "Finance",
    "Accounts Manager",
    "Accounts User",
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

if not frappe.db.exists("DocType", "Vehicle Plan"):
    frappe.throw("Vehicle planning is not configured on this site.")

date_raw = (frappe.form_dict.get("date") or "").strip()
try:
    plan_date = str(frappe.utils.getdate(date_raw)) if date_raw else frappe.utils.today()
except Exception:
    frappe.throw("Enter a valid plan date.")

plans = frappe.get_all(
    "Vehicle Plan",
    filters={"plan_date": plan_date, "status": ["!=", "Cancelled"]},
    fields=[
        "name",
        "plan_date",
        "vehicle",
        "project",
        "driver_name",
        "destination",
        "purpose",
        "notes",
        "status",
    ],
    order_by="creation asc",
    limit_page_length=200,
)

vehicle_ids = []
project_ids = []
for row in plans:
    if row.get("vehicle") and row.get("vehicle") not in vehicle_ids:
        vehicle_ids.append(row.get("vehicle"))
    if row.get("project") and row.get("project") not in project_ids:
        project_ids.append(row.get("project"))

vehicle_info = {}
if vehicle_ids:
    vehicle_meta = frappe.get_meta("Vehicle")
    vehicle_fields = ["name", "license_plate"]
    has_type = False
    for field in vehicle_meta.fields:
        if field.fieldname == "custom_vehicle_type":
            has_type = True
    if has_type:
        vehicle_fields.append("custom_vehicle_type")
    for row in frappe.get_all(
        "Vehicle",
        filters={"name": ["in", vehicle_ids]},
        fields=vehicle_fields,
        limit_page_length=500,
    ):
        info = {"plate": row.get("license_plate") or row.get("name")}
        if has_type:
            info["vehicleType"] = row.get("custom_vehicle_type")
        else:
            info["vehicleType"] = None
        vehicle_info[row.get("name")] = info

project_names = {}
if project_ids:
    for row in frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
        limit_page_length=500,
    ):
        project_names[row.get("name")] = row.get("project_name") or row.get("name")

plan_data = []
for row in plans:
    v = vehicle_info.get(row.get("vehicle")) or {}
    plan_data.append(
        {
            "id": row.get("name"),
            "date": str(row.get("plan_date")) if row.get("plan_date") else plan_date,
            "vehicle": row.get("vehicle"),
            "plate": v.get("plate") or row.get("vehicle"),
            "vehicleType": v.get("vehicleType"),
            "project": row.get("project"),
            "projectName": project_names.get(row.get("project")) if row.get("project") else None,
            "driverName": row.get("driver_name"),
            "destination": row.get("destination"),
            "purpose": row.get("purpose"),
            "notes": row.get("notes"),
            "status": row.get("status") or "Planned",
        }
    )

vehicle_choices = []
vehicle_meta = frappe.get_meta("Vehicle")
vehicle_fields = ["name", "license_plate"]
has_type = False
for field in vehicle_meta.fields:
    if field.fieldname == "custom_vehicle_type":
        has_type = True
if has_type:
    vehicle_fields.append("custom_vehicle_type")
for row in frappe.get_all(
    "Vehicle",
    fields=vehicle_fields,
    order_by="license_plate asc",
    limit_page_length=300,
):
    vehicle_choices.append(
        {
            "id": row.get("name"),
            "plate": row.get("license_plate") or row.get("name"),
            "vehicleType": row.get("custom_vehicle_type") if has_type else None,
        }
    )

purposes = []
if frappe.db.exists("DocType", "Vehicle Plan Purpose"):
    for row in frappe.get_all(
        "Vehicle Plan Purpose",
        filters={"enabled": 1},
        fields=["purpose"],
        order_by="purpose asc",
        limit_page_length=200,
    ):
        if row.get("purpose"):
            purposes.append(row.get("purpose"))

frappe.flags.result = {
    "ok": True,
    "data": {
        "date": plan_date,
        "plans": plan_data,
        "vehicles": vehicle_choices,
        "purposes": purposes,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
