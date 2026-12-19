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
GATE_ROLES = (
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
)

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

allowed = user == "Administrator"
gate_allowed = False
if not allowed:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        role_name = role_row.get("role")
        if role_name in ALLOWED_ROLES:
            allowed = True
        if role_name in GATE_ROLES:
            gate_allowed = True
if not allowed and not gate_allowed:
    frappe.throw("Not permitted.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


supplier_id = clean("id", 140)
if supplier_id and not allowed:
    frappe.throw("Only the Project Manager or Finance can edit an existing supplier.")
supplier_name = clean("supplier_name", 140)
group = clean("supplier_group", 80)
supplier_type = clean("supplier_type", 40) or "Company"
contact_person = clean("contact_person", 140)
contact_phone = clean("contact_phone", 40)
contact_email = clean("contact_email", 140)
location = clean("location", 140)

if not supplier_name and not supplier_id:
    frappe.throw("Enter the supplier name.")
if supplier_type not in ("Company", "Individual", "Partnership"):
    frappe.throw("Choose a valid supplier type.")

if supplier_id:
    if not frappe.db.exists("Supplier", supplier_id):
        frappe.throw("Supplier not found.")
    doc = frappe.get_doc("Supplier", supplier_id)
    if supplier_name:
        doc.supplier_name = supplier_name
    doc.supplier_type = supplier_type
    if group:
        if not frappe.db.exists("Supplier Group", group):
            frappe.throw("Choose a valid supplier group.")
        doc.supplier_group = group
    doc.flags.ignore_permissions = True
    doc.save()
else:
    if not frappe.db.exists("Supplier Group", group):
        group_rows = frappe.get_all(
            "Supplier Group",
            filters={"is_group": 0},
            fields=["name"],
            limit_page_length=1,
        )
        group = group_rows[0].get("name") if group_rows else "All Supplier Groups"
    existing = frappe.get_all(
        "Supplier",
        filters={"supplier_name": supplier_name},
        fields=["name"],
        limit_page_length=1,
    )
    if existing:
        frappe.throw("A supplier named " + supplier_name + " already exists (" + existing[0].get("name") + ").")
    doc = frappe.get_doc(
        {
            "doctype": "Supplier",
            "supplier_name": supplier_name,
            "supplier_type": supplier_type,
            "supplier_group": group,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()

meta_fields = {}
for field in frappe.get_meta("Supplier").fields:
    meta_fields[field.fieldname] = 1
changed = False
if contact_person and "custom_contact_person" in meta_fields:
    doc.custom_contact_person = contact_person
    changed = True
if contact_phone and "custom_contact_phone" in meta_fields:
    doc.custom_contact_phone = contact_phone
    changed = True
if contact_email and "custom_contact_email" in meta_fields:
    doc.custom_contact_email = contact_email
    changed = True
if location and "custom_location" in meta_fields:
    doc.custom_location = location
    changed = True
if changed:
    doc.flags.ignore_permissions = True
    doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.supplier_name or doc.name,
        "supplierGroup": doc.get("supplier_group"),
        "contactPerson": doc.get("custom_contact_person"),
        "phone": doc.get("custom_contact_phone"),
        "email": doc.get("custom_contact_email"),
        "location": doc.get("custom_location"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
