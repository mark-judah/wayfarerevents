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

search = (frappe.form_dict.get("q") or "").strip()
or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [
        ["supplier_name", "like", pattern],
        ["name", "like", pattern],
        ["custom_contact_phone", "like", pattern],
    ]
rows = frappe.get_all(
    "Supplier",
    or_filters=or_filters or None,
    fields=[
        "name",
        "supplier_name",
        "supplier_group",
        "supplier_type",
        "custom_contact_person",
        "custom_contact_phone",
        "custom_contact_email",
        "custom_location",
        "disabled",
    ],
    order_by="supplier_name asc",
    limit_page_length=200,
)
data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "name": row.get("supplier_name") or row.get("name"),
            "supplierGroup": row.get("supplier_group"),
            "supplierType": row.get("supplier_type"),
            "contactPerson": row.get("custom_contact_person"),
            "phone": row.get("custom_contact_phone"),
            "email": row.get("custom_contact_email"),
            "location": row.get("custom_location"),
            "disabled": bool(row.get("disabled")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
