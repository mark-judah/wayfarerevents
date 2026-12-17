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

name = (frappe.form_dict.get("name") or frappe.form_dict.get("cost_center_name") or "").strip()
parent = (frappe.form_dict.get("parent") or "").strip()
company = (frappe.form_dict.get("company") or "").strip()
if not name:
    frappe.throw("Enter the cost centre name.")
if len(name) > 120:
    name = name[:120]
if not parent:
    frappe.throw("Choose the parent cost centre group.")
if not frappe.db.exists("Cost Center", parent):
    frappe.throw("The parent cost centre group was not found.")
parent_row = frappe.db.get_value(
    "Cost Center", parent, ["is_group", "company"], as_dict=True
)
if not parent_row or not parent_row.get("is_group"):
    frappe.throw("Choose a cost centre group as the parent.")
if not company:
    company = parent_row.get("company")
if not company:
    companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
    if companies:
        company = companies[0].get("name")
if not company:
    frappe.throw("No company is configured on this site.")

existing = frappe.get_all(
    "Cost Center",
    filters={"cost_center_name": name, "parent_cost_center": parent},
    fields=["name"],
    limit_page_length=1,
)
if existing:
    frappe.throw("A cost centre with that name already exists under this group.")

doc = frappe.get_doc(
    {
        "doctype": "Cost Center",
        "cost_center_name": name,
        "parent_cost_center": parent,
        "company": company,
        "is_group": 0,
    }
)
doc.flags.ignore_permissions = True
doc.insert()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.cost_center_name,
        "parent": doc.parent_cost_center,
        "company": doc.company,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
