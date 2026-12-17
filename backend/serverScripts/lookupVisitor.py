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


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


def normalize_plate(raw):
    plate = ""
    for character in str(raw or "").upper():
        if (character >= "A" and character <= "Z") or (character >= "0" and character <= "9"):
            plate = plate + character
    return plate


def same_text(left, right):
    return (left or "").strip().lower() == (right or "").strip().lower()


def same_phone(left, right):
    left_digits = ""
    for ch in str(left or ""):
        if ch >= "0" and ch <= "9":
            left_digits = left_digits + ch
    right_digits = ""
    for ch in str(right or ""):
        if ch >= "0" and ch <= "9":
            right_digits = right_digits + ch
    if not left_digits or not right_digits:
        return True
    return left_digits[-9:] == right_digits[-9:]


last_entry_fields = [
    "name",
    "gate_time",
    "direction",
    "person_type",
    "person_name",
    "company",
    "phone",
    "id_number",
    "id_type",
    "employee",
    "employee_name",
    "visit_purpose",
    "purpose",
    "supplier",
    "supplier_name",
    "contractor_service",
    "supplier_activity",
    "payment_mode",
    "purchase_order",
    "delivery_note",
    "delivery_note_name",
    "project",
    "project_name",
    "vehicle",
    "vehicle_type",
    "vehicle_registration",
    "driver_name",
    "destination",
    "items",
    "notes",
]


def last_visit_from(gate_row):
    if not gate_row:
        return None
    return {
        "id": gate_row.get("name"),
        "gateTime": str(gate_row.get("gate_time")) if gate_row.get("gate_time") else None,
        "direction": gate_row.get("direction"),
        "personType": gate_row.get("person_type"),
        "personName": gate_row.get("person_name"),
        "company": gate_row.get("company"),
        "phone": gate_row.get("phone"),
        "idNumber": gate_row.get("id_number"),
        "idType": gate_row.get("id_type"),
        "employee": gate_row.get("employee"),
        "employeeName": gate_row.get("employee_name"),
        "visitPurpose": gate_row.get("visit_purpose"),
        "purpose": gate_row.get("purpose"),
        "supplier": gate_row.get("supplier"),
        "supplierName": gate_row.get("supplier_name"),
        "contractorService": gate_row.get("contractor_service"),
        "supplierActivity": gate_row.get("supplier_activity"),
        "paymentMode": gate_row.get("payment_mode"),
        "purchaseOrder": gate_row.get("purchase_order"),
        "deliveryNote": gate_row.get("delivery_note"),
        "deliveryNoteName": gate_row.get("delivery_note_name"),
        "project": gate_row.get("project"),
        "projectName": gate_row.get("project_name"),
        "vehicle": gate_row.get("vehicle"),
        "vehicleType": gate_row.get("vehicle_type"),
        "vehicleRegistration": gate_row.get("vehicle_registration"),
        "driverName": gate_row.get("driver_name"),
        "destination": gate_row.get("destination"),
        "items": gate_row.get("items"),
        "notes": gate_row.get("notes"),
    }


def latest_entry(filters):
    rows = frappe.get_all(
        "Gate Log",
        filters=filters,
        fields=last_entry_fields,
        order_by="gate_time desc, creation desc",
        limit_page_length=1,
    )
    return rows[0] if rows else None


id_number = clean("id_number", 80)
id_type = clean("id_type", 40)
name = clean("name", 140)
phone = clean("phone", 40)
plate = normalize_plate(clean("plate", 40))

visitor_rows = []
matched_by = None
if id_number:
    visitor_rows = frappe.get_all(
        "Visitor",
        filters={"id_number": id_number},
        fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
        limit_page_length=1,
    )
    if not visitor_rows and id_number.upper() != id_number:
        visitor_rows = frappe.get_all(
            "Visitor",
            filters={"id_number": id_number.upper()},
            fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
            limit_page_length=1,
        )
    if visitor_rows:
        matched_by = "id"

if not visitor_rows and phone:
    visitor_rows = frappe.get_all(
        "Visitor",
        filters={"phone": phone},
        fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
        limit_page_length=1,
    )
    if visitor_rows:
        matched_by = "phone"

if not visitor_rows and name:
    visitor_rows = frappe.get_all(
        "Visitor",
        filters={"visitor_name": name},
        fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
        limit_page_length=1,
    )
    if not visitor_rows:
        found = frappe.db.sql(
            "SELECT name FROM `tabVisitor` WHERE LOWER(visitor_name) = %(name)s LIMIT 1",
            {"name": name.lower()},
            as_dict=True,
        )
        if found:
            visitor_rows = frappe.get_all(
                "Visitor",
                filters={"name": found[0].get("name")},
                fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
                limit_page_length=1,
            )
    if visitor_rows:
        matched_by = "name"

plate_entry = None
if plate:
    plate_entry = latest_entry(
        {"vehicle_registration": plate, "direction": "In"}
    )
    if not plate_entry:
        plate_entry = latest_entry({"vehicle_no": plate, "direction": "In"})
    if not visitor_rows and plate_entry and plate_entry.get("visitor"):
        visitor_rows = frappe.get_all(
            "Visitor",
            filters={"name": plate_entry.get("visitor")},
            fields=["name", "visitor_name", "id_type", "id_number", "phone", "company"],
            limit_page_length=1,
        )
        if visitor_rows:
            matched_by = "plate"

last_entry = None
if visitor_rows:
    visitor = visitor_rows[0]
    last_entry = latest_entry({"visitor": visitor.get("name")})
    if not last_entry:
        last_entry = latest_entry({"id_number": visitor.get("id_number")})
    if not last_entry and plate_entry:
        last_entry = plate_entry
elif plate_entry:
    last_entry = plate_entry
elif id_number:
    last_entry = latest_entry({"id_number": id_number})
elif phone:
    last_entry = latest_entry({"phone": phone})
elif name:
    found_entry = frappe.db.sql(
        "SELECT name FROM `tabGate Log` WHERE LOWER(person_name) = %(name)s ORDER BY gate_time DESC LIMIT 1",
        {"name": name.lower()},
        as_dict=True,
    )
    if found_entry:
        last_entry = latest_entry({"name": found_entry[0].get("name")})

flag_reason = None
if visitor_rows:
    visitor = visitor_rows[0]
    differences = []
    if name and not same_text(name, visitor.get("visitor_name")):
        differences.append("name differs from the registered name " + str(visitor.get("visitor_name")))
    if phone and not same_phone(phone, visitor.get("phone")):
        differences.append("phone differs from the registered phone " + str(visitor.get("phone") or "none"))
    if id_number and not same_text(id_number, visitor.get("id_number")):
        differences.append("ID differs from the registered ID " + str(visitor.get("id_number")))
    if differences:
        flag_reason = "This person is already on file: " + "; ".join(differences) + ". Confirm identity."
elif last_entry:
    differences = []
    if name and not same_text(name, last_entry.get("person_name")):
        differences.append("name differs from last visit (" + str(last_entry.get("person_name")) + ")")
    if phone and not same_phone(phone, last_entry.get("phone")):
        differences.append("phone differs from last visit")
    if id_number and last_entry.get("id_number") and not same_text(id_number, last_entry.get("id_number")):
        differences.append("ID differs from last visit")
    if differences:
        flag_reason = "; ".join(differences) + ". Confirm identity."

match = None
if visitor_rows or last_entry:
    visitor = visitor_rows[0] if visitor_rows else None
    match = {
        "visitor": {
            "id": visitor.get("name"),
            "name": visitor.get("visitor_name"),
            "idType": visitor.get("id_type"),
            "idNumber": visitor.get("id_number"),
            "phone": visitor.get("phone"),
            "company": visitor.get("company"),
        }
        if visitor
        else None,
        "matchedBy": matched_by or "history",
        "flagged": bool(flag_reason),
        "flagReason": flag_reason,
        "lastVisit": last_visit_from(last_entry),
    }

frappe.flags.result = {
    "ok": True,
    "data": {"match": match},
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
