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

project_name = (frappe.form_dict.get("project_name") or "").strip()
venue = (frappe.form_dict.get("venue") or "").strip()
contact = (frappe.form_dict.get("contact") or "").strip()
contact_phone = (frappe.form_dict.get("contact_phone") or "").strip()
max_casuals = frappe.utils.cint(frappe.form_dict.get("max_casuals"))
max_days = frappe.utils.cint(frappe.form_dict.get("max_days"))
start_raw = (frappe.form_dict.get("start_date") or "").strip()
end_raw = (frappe.form_dict.get("end_date") or "").strip()
enquiry_id = (frappe.form_dict.get("enquiry") or "").strip()

enquiry = None
if enquiry_id:
    if not frappe.db.exists("Event Enquiry", enquiry_id):
        frappe.throw("The selected enquiry was not found.")
    enquiry = frappe.get_doc("Event Enquiry", enquiry_id)
    if enquiry.get("project"):
        frappe.throw("This enquiry is already linked to an event.")
    if not project_name:
        project_name = enquiry.get("customer_name") or enquiry.get("name")
    if not start_raw and enquiry.get("event_date"):
        start_raw = str(enquiry.get("event_date"))
    if not end_raw and enquiry.get("event_date"):
        end_raw = str(enquiry.get("event_date"))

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

companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
company = companies[0].get("name") if companies else None
if not company:
    frappe.throw("No company is configured on this site.")

project_meta = frappe.get_meta("Project")
project_fields = {}
for field in project_meta.fields:
    project_fields[field.fieldname] = 1

doc = frappe.new_doc("Project")
doc.project_name = project_name
doc.company = company
doc.status = "Open"
doc.naming_series = "PROJ-.####"
if start_date:
    doc.expected_start_date = start_date
if end_date:
    doc.expected_end_date = end_date
if venue and "custom_venue" in project_fields:
    doc.custom_venue = venue
if contact and "custom_event_contact" in project_fields:
    doc.custom_event_contact = contact
if contact_phone and "custom_event_contact_phone" in project_fields:
    doc.custom_event_contact_phone = contact_phone
if max_casuals > 0 and "custom_max_casuals" in project_fields:
    doc.custom_max_casuals = max_casuals
if max_days > 0 and "custom_max_days" in project_fields:
    doc.custom_max_days = max_days
if enquiry:
    if "event_enquiry" in project_fields:
        doc.event_enquiry = enquiry_id
    if enquiry.get("customer") and "customer" in project_fields:
        doc.customer = enquiry.get("customer")
doc.flags.ignore_permissions = True
doc.insert()

if enquiry:
    enquiry_meta = frappe.get_meta("Event Enquiry")
    enquiry_fields = {}
    for field in enquiry_meta.fields:
        enquiry_fields[field.fieldname] = 1
    if "project" in enquiry_fields:
        frappe.db.set_value("Event Enquiry", enquiry_id, "project", doc.name)

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.project_name,
        "status": doc.status,
        "startDate": str(doc.expected_start_date) if doc.get("expected_start_date") else None,
        "endDate": str(doc.expected_end_date) if doc.get("expected_end_date") else None,
        "venue": doc.get("custom_venue"),
        "contact": doc.get("custom_event_contact"),
        "contactPhone": doc.get("custom_event_contact_phone"),
        "maxCasuals": frappe.utils.cint(doc.get("custom_max_casuals")),
        "maxDays": frappe.utils.cint(doc.get("custom_max_days")),
        "enquiry": enquiry_id or None,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
