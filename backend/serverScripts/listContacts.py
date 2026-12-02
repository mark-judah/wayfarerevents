ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Event Manager",
    "Wayfarer Event Manager",
    "HR Manager",
    "Wayfarer HR Manager",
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

category = (frappe.form_dict.get("category") or "employees").strip()
if category not in ("employees", "suppliers", "contractors", "visitors", "customers", "events"):
    frappe.throw("Unknown contact category.")

needle = (frappe.form_dict.get("q") or "").strip().lower()
if len(needle) > 80:
    needle = needle[:80]


def text(value, fallback=""):
    if value is None:
        return fallback
    value = str(value).strip()
    return value or fallback


def add_contact(items, seen, item):
    phone = text(item.get("phone"))
    name = text(item.get("name"))
    email = text(item.get("email"))
    if not name or not (phone or email):
        return
    key = phone.replace(" ", "") if phone else (name.lower() + "|" + email.lower())
    if key in seen:
        return
    seen.add(key)
    item["name"] = name
    item["phone"] = phone or None
    item["email"] = email or None
    item["detail"] = text(item.get("detail"))
    item["subdetail"] = text(item.get("subdetail")) or None
    items.append(item)


items = []
seen = set()

if category == "employees":
    rows = frappe.get_all(
        "Employee",
        filters={"status": "Active"},
        fields=[
            "name",
            "employee_name",
            "cell_number",
            "prefered_email",
            "personal_email",
            "designation",
            "employment_type",
            "department",
        ],
        order_by="employee_name asc",
        limit_page_length=2000,
    )
    for row in rows:
        name = text(row.get("employee_name"), row.get("name"))
        phone = text(row.get("cell_number"))
        email = text(row.get("prefered_email")) or text(row.get("personal_email"))
        if not phone and not email:
            continue
        detail = text(row.get("designation")) or text(row.get("employment_type")) or "Employee"
        sub = text(row.get("employment_type"))
        if sub and sub != detail:
            sub = sub + (" · " + text(row.get("department")) if row.get("department") else "")
        else:
            sub = text(row.get("department"))
        add_contact(
            items,
            seen,
            {
                "id": "employee:" + row.get("name"),
                "name": name,
                "phone": phone,
                "email": email,
                "detail": detail,
                "subdetail": sub,
            },
        )

elif category in ("suppliers", "contractors"):
    is_contractor = category == "contractors"
    rows = frappe.get_all(
        "Supplier",
        filters={"disabled": 0},
        fields=[
            "name",
            "supplier_name",
            "supplier_group",
            "custom_contact_person",
            "custom_contact_phone",
            "custom_contact_email",
            "custom_location",
        ],
        order_by="supplier_name asc",
        limit_page_length=1000,
    )
    for row in rows:
        group = text(row.get("supplier_group"))
        if is_contractor != (group == "Contractor"):
            continue
        add_contact(
            items,
            seen,
            {
                "id": "supplier:" + row.get("name"),
                "name": text(row.get("custom_contact_person"))
                or text(row.get("supplier_name"), row.get("name")),
                "phone": row.get("custom_contact_phone"),
                "email": row.get("custom_contact_email"),
                "detail": ("Contractor" if is_contractor else "Supplier")
                + (" · " + group if group and group != "Contractor" else ""),
                "subdetail": text(row.get("supplier_name")) or row.get("name"),
                "location": text(row.get("custom_location")) or None,
            },
        )

    gate_rows = frappe.get_all(
        "Gate Log",
        filters={"person_type": "Contractor" if is_contractor else "Supplier"},
        fields=[
            "name",
            "person_name",
            "phone",
            "supplier_name",
            "supplier_activity",
            "contractor_service",
            "driver_name",
            "gate_time",
        ],
        order_by="gate_time desc",
        limit_page_length=1000,
    )
    for row in gate_rows:
        name = text(row.get("driver_name")) or text(row.get("person_name"))
        detail = text(row.get("supplier_name")) or ("Contractor" if is_contractor else "Supplier")
        sub = (
            text(row.get("contractor_service"))
            if is_contractor
            else text(row.get("supplier_activity"))
        )
        add_contact(
            items,
            seen,
            {
                "id": "gate:" + row.get("name"),
                "name": name,
                "phone": row.get("phone"),
                "email": None,
                "detail": detail,
                "subdetail": sub,
                "lastSeen": str(row.get("gate_time")) if row.get("gate_time") else None,
            },
        )

elif category == "events":
    rows = frappe.get_all(
        "Project",
        fields=[
            "name",
            "project_name",
            "custom_event_contact",
            "custom_event_contact_phone",
            "status",
            "expected_start_date",
        ],
        order_by="expected_start_date desc",
        limit_page_length=2000,
    )
    for row in rows:
        phone = text(row.get("custom_event_contact_phone"))
        name = text(row.get("custom_event_contact"))
        if not phone or not name:
            continue
        add_contact(
            items,
            seen,
            {
                "id": "event:" + row.get("name"),
                "name": name,
                "phone": phone,
                "email": None,
                "detail": text(row.get("project_name"), row.get("name")),
                "subdetail": text(row.get("status")) or None,
                "lastSeen": str(row.get("expected_start_date"))
                if row.get("expected_start_date")
                else None,
            },
        )

elif category == "visitors":
    rows = frappe.get_all(
        "Gate Log",
        filters={"person_type": "Visitor"},
        fields=[
            "name",
            "person_name",
            "phone",
            "id_number",
            "employee_name",
            "visit_purpose",
            "gate_time",
        ],
        order_by="gate_time desc",
        limit_page_length=2000,
    )
    for row in rows:
        host = text(row.get("employee_name"))
        add_contact(
            items,
            seen,
            {
                "id": "visitor:" + row.get("name"),
                "name": row.get("person_name"),
                "phone": row.get("phone"),
                "email": None,
                "detail": ("Visiting " + host) if host else "Visitor",
                "subdetail": text(row.get("visit_purpose")) or None,
                "lastSeen": str(row.get("gate_time")) if row.get("gate_time") else None,
            },
        )

else:
    rows = frappe.get_all(
        "Event Enquiry",
        fields=[
            "name",
            "customer_name",
            "customer",
            "phone",
            "email",
            "event_type",
            "status",
            "creation",
        ],
        order_by="creation desc",
        limit_page_length=2000,
    )
    for row in rows:
        detail = text(row.get("customer")) or text(row.get("event_type")) or "Customer"
        add_contact(
            items,
            seen,
            {
                "id": "enquiry:" + row.get("name"),
                "name": row.get("customer_name"),
                "phone": row.get("phone"),
                "email": row.get("email"),
                "detail": detail,
                "subdetail": text(row.get("status")) or None,
                "lastSeen": str(row.get("creation")) if row.get("creation") else None,
            },
        )

if needle:
    filtered = []
    for item in items:
        haystack = " ".join(
            [
                text(item.get("name")),
                text(item.get("phone")),
                text(item.get("email")),
                text(item.get("detail")),
                text(item.get("subdetail")),
                text(item.get("location")),
            ]
        ).lower()
        if needle in haystack:
            filtered.append(item)
    items = filtered

items.sort(key=lambda item: text(item.get("name")).lower())

frappe.flags.result = {
    "ok": True,
    "data": items,
    "meta": {
        "category": category,
        "total": len(items),
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
