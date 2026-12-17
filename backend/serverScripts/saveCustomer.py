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


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


customer_id = clean("id", 140)
customer_name = clean("customer_name", 140)
customer_type = clean("customer_type", 40) or "Company"
phone = clean("phone", 40)
email = clean("email", 140)

if not customer_name and not customer_id:
    frappe.throw("Enter the customer name.")
if customer_type not in ("Company", "Individual", "Partnership"):
    frappe.throw("Choose a valid customer type.")

if customer_id:
    if not frappe.db.exists("Customer", customer_id):
        frappe.throw("Customer not found.")
    doc = frappe.get_doc("Customer", customer_id)
    if customer_name:
        doc.customer_name = customer_name
    doc.customer_type = customer_type
else:
    existing = frappe.get_all(
        "Customer",
        filters={"customer_name": customer_name},
        fields=["name"],
        limit_page_length=1,
    )
    if existing:
        frappe.throw("A customer named " + customer_name + " already exists (" + existing[0].get("name") + ").")
    group = None
    groups = frappe.get_all(
        "Customer Group",
        filters={"is_group": 0},
        fields=["name"],
        order_by="name asc",
        limit_page_length=5,
    )
    for row in groups:
        if row.get("name") == "Commercial":
            group = row.get("name")
    if not group and groups:
        group = groups[0].get("name")
    territory = None
    territories = frappe.get_all(
        "Territory",
        filters={"is_group": 0},
        fields=["name"],
        order_by="name asc",
        limit_page_length=5,
    )
    for row in territories:
        if row.get("name") == "All Territories":
            territory = row.get("name")
    if not territory and territories:
        territory = territories[0].get("name")
    doc = frappe.get_doc(
        {
            "doctype": "Customer",
            "customer_name": customer_name,
            "customer_type": customer_type,
            "customer_group": group,
            "territory": territory,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()

if phone:
    doc.mobile_no = phone
if email:
    doc.email_id = email
if phone or email:
    doc.flags.ignore_permissions = True
    doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.customer_name or doc.name,
        "customerType": doc.get("customer_type"),
        "phone": doc.get("mobile_no"),
        "email": doc.get("email_id"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
