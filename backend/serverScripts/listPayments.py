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

today = frappe.utils.today()
month_start = str(frappe.utils.getdate(today).replace(day=1))


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


from_date = clean("from_date", 20) or month_start
to_date = clean("to_date", 20) or str(today)
try:
    from_date = str(frappe.utils.getdate(from_date))
    to_date = str(frappe.utils.getdate(to_date))
except Exception:
    frappe.throw("Enter valid from and to dates.")
if from_date > to_date:
    frappe.throw("The from date cannot be after the to date.")

direction_filter = clean("direction", 10) or "all"
if direction_filter not in ("all", "in", "out"):
    frappe.throw("Unknown payment direction.")
category_filter = clean("category", 40) or "all"

payment_entries = frappe.get_all(
    "Payment Entry",
    filters={
        "docstatus": 1,
        "posting_date": ["between", [from_date, to_date]],
    },
    fields=[
        "name",
        "posting_date",
        "payment_type",
        "party_type",
        "party",
        "party_name",
        "paid_amount",
        "mode_of_payment",
        "reference_no",
        "cost_center",
        "project",
        "remarks",
    ],
    order_by="posting_date desc, name desc",
    limit_page_length=500,
)

pe_names = []
for row in payment_entries:
    pe_names.append(row.get("name"))

refs_by_parent = {}
if pe_names:
    refs = frappe.get_all(
        "Payment Entry Reference",
        filters={"parent": ["in", pe_names]},
        fields=["parent", "reference_doctype", "reference_name", "allocated_amount"],
    )
    for ref in refs:
        parent = ref.get("parent")
        if parent not in refs_by_parent:
            refs_by_parent[parent] = []
        refs_by_parent[parent].append(ref)

project_ids = []
for row in payment_entries:
    project = row.get("project")
    if project and project not in project_ids:
        project_ids.append(project)

journal_entries = frappe.get_all(
    "Journal Entry",
    filters={
        "docstatus": 1,
        "posting_date": ["between", [from_date, to_date]],
        "custom_payment_kind": "Crew wages",
    },
    fields=[
        "name",
        "posting_date",
        "cheque_no",
        "user_remark",
        "custom_event",
        "custom_amount",
    ],
    order_by="posting_date desc, name desc",
    limit_page_length=200,
)
for row in journal_entries:
    project = row.get("custom_event")
    if project and project not in project_ids:
        project_ids.append(project)

project_names = {}
if project_ids:
    projects = frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
        limit_page_length=200,
    )
    for project in projects:
        project_names[project.get("name")] = project.get("project_name") or project.get("name")

data = []
for row in payment_entries:
    refs = refs_by_parent.get(row.get("name")) or []
    claim_ref = None
    for ref in refs:
        if ref.get("reference_doctype") == "Expense Claim" and claim_ref is None:
            claim_ref = ref.get("reference_name")
    if row.get("payment_type") == "Receive":
        category = "Customer receipt" if row.get("party_type") == "Customer" else "Receipt"
        direction = "In"
    elif row.get("party_type") == "Employee" and claim_ref:
        category = "Expense claim"
        direction = "Out"
    elif row.get("party_type") == "Supplier":
        category = "Supplier payment"
        direction = "Out"
    else:
        category = "Payment"
        direction = "Out"
    if direction_filter != "all" and direction.lower() != direction_filter:
        continue
    if category_filter != "all" and category.lower() != category_filter.lower():
        continue
    project_id = row.get("project")
    entry = {
        "id": row.get("name"),
        "source": "payment_entry",
        "date": str(row.get("posting_date")) if row.get("posting_date") else None,
        "direction": direction,
        "category": category,
        "party": row.get("party"),
        "partyName": row.get("party_name") or row.get("party"),
        "amount": frappe.utils.flt(row.get("paid_amount")),
        "mode": row.get("mode_of_payment"),
        "reference": row.get("reference_no"),
        "document": claim_ref or None,
        "event": project_id,
        "eventName": project_names.get(project_id) if project_id else None,
        "costCenter": row.get("cost_center"),
        "remarks": row.get("remarks"),
    }
    data.append(entry)

for row in journal_entries:
    if direction_filter not in ("all", "out"):
        continue
    if category_filter != "all" and category_filter.lower() != "crew wages":
        continue
    project_id = row.get("custom_event")
    data.append(
        {
            "id": row.get("name"),
            "source": "journal_entry",
            "date": str(row.get("posting_date")) if row.get("posting_date") else None,
            "direction": "Out",
            "category": "Crew wages",
            "party": None,
            "partyName": project_names.get(project_id) if project_id else "Crew wages",
            "amount": frappe.utils.flt(row.get("custom_amount")),
            "mode": None,
            "reference": row.get("cheque_no"),
            "document": row.get("name"),
            "event": project_id,
            "eventName": project_names.get(project_id) if project_id else None,
            "costCenter": None,
            "remarks": row.get("user_remark"),
        }
    )

data.sort(key=lambda item: ((item.get("date") or ""), (item.get("id") or "")), reverse=True)

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {
        "fromDate": from_date,
        "toDate": to_date,
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
