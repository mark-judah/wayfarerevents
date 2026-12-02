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

try:
    limit = int(frappe.form_dict.get("limit") or 50)
except Exception:
    limit = 50
if limit < 1:
    limit = 1
if limit > 200:
    limit = 200

try:
    offset = int(frappe.form_dict.get("offset") or 0)
except Exception:
    offset = 0
if offset < 0:
    offset = 0
if offset > 5000:
    offset = 5000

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
    fields=fields,
    order_by="modified desc",
    limit_page_length=limit + 1,
    start=offset,
)
has_more = len(rows) > limit
if has_more:
    rows = rows[:limit]

names = []
for row in rows:
    names.append(row.get("name"))

cost_by_enquiry = {}
if names and frappe.db.exists("DocType", "Event Enquiry Cost"):
    cost_meta = frappe.get_meta("Event Enquiry Cost")
    cost_present = {}
    for field in cost_meta.fields:
        cost_present[field.fieldname] = 1
    if "parent" in cost_present and "amount" in cost_present:
        costs = frappe.get_all(
            "Event Enquiry Cost",
            filters={"parent": ["in", names]},
            fields=["parent", "amount"],
        )
        for cost in costs:
            parent = cost.get("parent")
            cost_by_enquiry[parent] = cost_by_enquiry.get(parent, 0) + frappe.utils.flt(
                cost.get("amount")
            )

data = []
for row in rows:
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

    data.append(
        {
            "id": row.get("name"),
            "title": title,
            "customer": row.get("customer"),
            "customerName": row.get("customer_name"),
            "eventType": row.get("event_type"),
            "guests": guests,
            "status": status,
            "eventDate": str(event_date) if event_date else None,
            "venue": row.get("venue"),
            "estimatedValue": frappe.utils.flt(cost_by_enquiry.get(row.get("name"), 0)),
            "quotation": row.get("quotation"),
            "salesOrder": row.get("sales_order"),
            "project": row.get("project"),
            "createdAt": str(row.get("creation")) if row.get("creation") else None,
            "modifiedAt": str(row.get("modified")) if row.get("modified") else None,
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {
        "limit": limit,
        "offset": offset,
        "hasMore": has_more,
        "nextOffset": offset + len(data) if has_more else None,
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
