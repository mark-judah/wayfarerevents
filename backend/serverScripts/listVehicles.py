ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Wayfarer Finance",
    "Finance",
    "Accounts Manager",
    "Accounts User",
    "Purchase Manager",
    "Purchase User",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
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
    frappe.throw("Not permitted.")

if not frappe.db.exists("DocType", "Vehicle"):
    frappe.throw("Vehicles are not configured on this site.")

search = (frappe.form_dict.get("q") or "").strip()
if len(search) > 80:
    search = search[:80]
exact_id = (frappe.form_dict.get("id") or "").strip()

vehicle_meta = frappe.get_meta("Vehicle")
meta_fields = []
for field in vehicle_meta.fields:
    meta_fields.append(field.fieldname)
has_type = "custom_vehicle_type" in meta_fields

fields = ["name", "license_plate", "make", "model"]
if has_type:
    fields.append("custom_vehicle_type")

filters = {}
if exact_id:
    filters["name"] = exact_id

or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters.append(["license_plate", "like", pattern])
    or_filters.append(["name", "like", pattern])
    or_filters.append(["make", "like", pattern])
    or_filters.append(["model", "like", pattern])
    if has_type:
        or_filters.append(["custom_vehicle_type", "like", pattern])

rows = frappe.get_all(
    "Vehicle",
    filters=filters or None,
    or_filters=or_filters or None,
    fields=fields,
    order_by="license_plate asc",
    limit_page_length=200,
)

data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "plate": row.get("license_plate") or row.get("name"),
            "vehicleType": row.get("custom_vehicle_type") if has_type else None,
            "make": row.get("make") or None,
            "model": row.get("model") or None,
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
