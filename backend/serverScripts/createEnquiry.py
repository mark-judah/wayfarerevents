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

customer_name = (frappe.form_dict.get("customer_name") or "").strip()
phone = (frappe.form_dict.get("phone") or "").strip()
event_type = (frappe.form_dict.get("event_type") or "").strip()
date_raw = (frappe.form_dict.get("event_date") or "").strip()
guests_raw = frappe.form_dict.get("guests")

if not customer_name:
    frappe.throw("Enter the customer's name.")
if not phone:
    frappe.throw("Enter the customer's phone number.")
if event_type and frappe.db.exists("DocType", "Event Type"):
    if not frappe.db.exists("Event Type", event_type):
        frappe.throw("Choose a valid event type.")

event_date = None
if date_raw:
    try:
        event_date = str(frappe.utils.getdate(date_raw))
    except Exception:
        frappe.throw("Enter a valid event date.")

guests = frappe.utils.cint(guests_raw)
if guests < 0:
    frappe.throw("Guests cannot be negative.")

doc = frappe.new_doc("Event Enquiry")
doc.customer_name = customer_name
doc.phone = phone
doc.status = "New"
doc.source = "Mobile app"
if event_type:
    doc.event_type = event_type
if event_date:
    doc.event_date = event_date
if guests > 0:
    doc.guests = guests
doc.flags.ignore_permissions = True
doc.insert()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.customer_name,
        "status": doc.status,
        "eventType": doc.get("event_type"),
        "eventDate": str(doc.get("event_date")) if doc.get("event_date") else None,
        "guests": frappe.utils.cint(doc.get("guests")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
