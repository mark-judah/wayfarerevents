ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Event Manager",
    "Wayfarer Event Manager",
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

event_id = (frappe.form_dict.get("id") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")
if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

project_name = (frappe.form_dict.get("project_name") or "").strip()
venue = (frappe.form_dict.get("venue") or "").strip()
contact = (frappe.form_dict.get("contact") or "").strip()
contact_phone = (frappe.form_dict.get("contact_phone") or "").strip()
start_raw = (frappe.form_dict.get("start_date") or "").strip()
end_raw = (frappe.form_dict.get("end_date") or "").strip()
max_casuals = frappe.utils.cint(frappe.form_dict.get("max_casuals"))
max_days = frappe.utils.cint(frappe.form_dict.get("max_days"))

if not project_name:
    frappe.throw("Enter the event name.")
if max_casuals < 0 or max_days < 0:
    frappe.throw("Maximum casuals and days cannot be negative.")

start_date = None
end_date = None
if start_raw:
    try:
        start_date = str(frappe.utils.getdate(start_raw))
    except Exception:
        frappe.throw("Enter a valid start date.")
if end_raw:
    try:
        end_date = str(frappe.utils.getdate(end_raw))
    except Exception:
        frappe.throw("Enter a valid end date.")
if start_date and end_date and end_date < start_date:
    frappe.throw("End date cannot be before the start date.")

project_meta = frappe.get_meta("Project")
present = {}
for field in project_meta.fields:
    present[field.fieldname] = 1

doc = frappe.get_doc("Project", event_id)
doc.project_name = project_name
if start_date:
    doc.expected_start_date = start_date
else:
    doc.expected_start_date = None
if end_date:
    doc.expected_end_date = end_date
else:
    doc.expected_end_date = None
if "custom_venue" in present:
    doc.custom_venue = venue or None
if "custom_event_contact" in present:
    doc.custom_event_contact = contact or None
if "custom_event_contact_phone" in present:
    doc.custom_event_contact_phone = contact_phone or None
if "custom_max_casuals" in present:
    doc.custom_max_casuals = max_casuals
if "custom_max_days" in present:
    doc.custom_max_days = max_days
doc.flags.ignore_permissions = True
doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.project_name,
        "venue": doc.get("custom_venue"),
        "contact": doc.get("custom_event_contact"),
        "contactPhone": doc.get("custom_event_contact_phone"),
        "maxCasuals": frappe.utils.cint(doc.get("custom_max_casuals")),
        "maxDays": frappe.utils.cint(doc.get("custom_max_days")),
        "startDate": str(doc.expected_start_date) if doc.get("expected_start_date") else None,
        "endDate": str(doc.expected_end_date) if doc.get("expected_end_date") else None,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
