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

doctype = (frappe.form_dict.get("doctype") or "").strip()
if doctype not in (
    "Supplier",
    "Purchase Order",
    "Delivery Note",
    "Project",
    "Vehicle",
    "Employee",
):
    frappe.throw("Unknown document type.")

search = (frappe.form_dict.get("q") or "").strip()
if len(search) > 80:
    search = search[:80]

employee_type = (frappe.form_dict.get("employee_type") or "").strip()
supplier_kind = (frappe.form_dict.get("supplier_kind") or "").strip()

filters = {}
if doctype == "Supplier":
    filters["disabled"] = 0
    if supplier_kind == "contractor":
        filters["supplier_group"] = "Contractor"
elif doctype == "Employee":
    filters["status"] = "Active"
elif doctype == "Delivery Note":
    filters["docstatus"] = ["<", 2]
    if employee_type == "casual":
        filters["employment_type"] = "Casual"
    elif employee_type == "staff":
        filters["employment_type"] = ["!=", "Casual"]

if doctype == "Supplier":
    fields = ["name", "supplier_name", "supplier_group"]
    search_fields = ["supplier_name", "name"]
elif doctype == "Employee":
    fields = ["name", "employee_name", "employment_type", "designation", "cell_number", "image", "custom_id_number"]
    search_fields = ["employee_name", "name", "cell_number"]
elif doctype == "Purchase Order":
    fields = ["name", "supplier", "transaction_date"]
    search_fields = ["name", "supplier"]
elif doctype == "Delivery Note":
    fields = ["name", "customer_name", "posting_date"]
    search_fields = ["name", "customer_name"]
elif doctype == "Project":
    fields = ["name", "project_name", "status", "expected_start_date"]
    search_fields = ["project_name", "name"]
else:
    fields = ["name", "license_plate", "make", "model"]
    search_fields = ["license_plate", "name", "make", "model"]

or_filters = []
if search:
    pattern = "%" + search + "%"
    for field in search_fields:
        or_filters.append([field, "like", pattern])

rows = frappe.get_all(
    doctype,
    filters=filters or None,
    or_filters=or_filters or None,
    fields=fields,
    limit_page_length=20,
    order_by="modified desc",
)

options = []
for row in rows:
    name = row.get("name")
    if doctype == "Supplier":
        group = row.get("supplier_group")
        if supplier_kind == "supplier" and group == "Contractor":
            continue
        label = row.get("supplier_name") or name
        detail = name
        if group:
            detail = group + " · " + detail
    elif doctype == "Employee":
        label = row.get("employee_name") or name
        detail_parts = [row.get("employment_type"), row.get("designation"), row.get("cell_number")]
        detail = " · ".join([part for part in detail_parts if part]) or name
    elif doctype == "Purchase Order":
        label = name
        detail = row.get("supplier") or ""
        if row.get("transaction_date"):
            detail = (detail + " · " if detail else "") + str(row.get("transaction_date"))
    elif doctype == "Delivery Note":
        label = name
        detail = row.get("customer_name") or ""
        if row.get("posting_date"):
            detail = (detail + " · " if detail else "") + str(row.get("posting_date"))
    elif doctype == "Project":
        label = row.get("project_name") or name
        detail = row.get("status") or ""
        if row.get("expected_start_date"):
            detail = (detail + " · " if detail else "") + str(row.get("expected_start_date"))
    else:
        label = row.get("license_plate") or name
        detail = " ".join(
            [part for part in [row.get("make"), row.get("model")] if part]
        )
    option = {"id": name, "label": label, "detail": detail}
    if doctype == "Employee":
        option["photo"] = row.get("image") or None
        option["idNumber"] = row.get("custom_id_number") or None
        option["employmentType"] = row.get("employment_type") or None
    options.append(option)

frappe.flags.result = {
    "ok": True,
    "data": options,
    "meta": {"doctype": doctype, "serverTime": frappe.utils.now_datetime().isoformat()},
}
