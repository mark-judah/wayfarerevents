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

if not frappe.db.exists("DocType", "Event Enquiry"):
    frappe.throw("Enquiries are not available on this site.")

enquiry_id = (frappe.form_dict.get("id") or "").strip()
if not enquiry_id:
    frappe.throw("Choose an enquiry.")

meta = frappe.get_meta("Event Enquiry")
present = {}
for field in meta.fields:
    present[field.fieldname] = 1

candidates = (
    "customer",
    "customer_name",
    "event_type",
    "guests",
    "status",
    "venue",
    "event_date",
    "expected_start_date",
    "expected_end_date",
    "quotation",
    "sales_order",
    "project",
    "subject",
    "title",
)
fields = ["name", "creation", "modified"]
for candidate in candidates:
    if candidate in present:
        fields.append(candidate)

rows = frappe.get_all(
    "Event Enquiry",
    filters={"name": enquiry_id},
    fields=fields,
    limit_page_length=1,
)
if not rows:
    frappe.throw("Enquiry not found.")
row = rows[0]

costs = []
estimated_value = 0
if frappe.db.exists("DocType", "Event Enquiry Cost"):
    cost_meta = frappe.get_meta("Event Enquiry Cost")
    cost_present = {}
    for field in cost_meta.fields:
        cost_present[field.fieldname] = 1

    cost_candidates = ("category", "item", "description", "qty", "rate", "amount")
    cost_fields = ["name"]
    for candidate in cost_candidates:
        if candidate in cost_present:
            cost_fields.append(candidate)

    cost_rows = frappe.get_all(
        "Event Enquiry Cost",
        filters={"parent": enquiry_id},
        fields=cost_fields,
        order_by="idx asc",
    )
    for cost in cost_rows:
        amount = frappe.utils.flt(cost.get("amount"))
        estimated_value = estimated_value + amount
        costs.append(
            {
                "id": cost.get("name"),
                "category": cost.get("category"),
                "item": cost.get("item"),
                "description": cost.get("description"),
                "qty": frappe.utils.flt(cost.get("qty")),
                "rate": frappe.utils.flt(cost.get("rate")),
                "amount": amount,
            }
        )

status = row.get("status")
if not status:
    if row.get("project"):
        status = "Project"
    elif row.get("sales_order"):
        status = "Order"
    elif row.get("quotation"):
        status = "Quotation"
    else:
        status = "Open"

event_date = row.get("event_date") or row.get("expected_start_date") or row.get("creation")
title = (
    row.get("title")
    or row.get("subject")
    or row.get("customer_name")
    or row.get("customer")
    or row.get("name")
)
guests = row.get("guests")
if guests is not None:
    guests = frappe.utils.cint(guests)

frappe.flags.result = {
    "ok": True,
    "data": {
        "enquiry": {
            "id": row.get("name"),
            "title": title,
            "customer": row.get("customer"),
            "customerName": row.get("customer_name"),
            "eventType": row.get("event_type"),
            "guests": guests,
            "status": status,
            "eventDate": str(event_date) if event_date else None,
            "venue": row.get("venue"),
            "estimatedValue": estimated_value,
            "quotation": row.get("quotation"),
            "salesOrder": row.get("sales_order"),
            "project": row.get("project"),
            "createdAt": str(row.get("creation")) if row.get("creation") else None,
            "modifiedAt": str(row.get("modified")) if row.get("modified") else None,
        },
        "costs": costs,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
