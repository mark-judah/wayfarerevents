ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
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
    frappe.throw("Only security staff can record gate entries.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value or None


def require(value, message):
    if not value:
        frappe.throw(message)
    return value


direction = clean("direction", 10)
if direction not in ("In", "Out"):
    frappe.throw("Choose whether the person or vehicle is entering or leaving.")

person_type = clean("person_type", 40)
if person_type not in (
    "Visitor",
    "Supplier",
    "Contractor",
    "Staff",
    "Casual",
    "Company Vehicle",
):
    frappe.throw("Choose a valid person type.")

client_id = clean("client_id", 80)
already_recorded = False
if client_id:
    existing = frappe.db.get_value("Gate Log", {"client_id": client_id}, "name")
    if existing:
        doc = frappe.get_doc("Gate Log", existing)
        frappe.flags.result = {
            "ok": True,
            "data": {
                "id": doc.name,
                "gateTime": str(doc.gate_time) if doc.gate_time else None,
                "direction": doc.direction,
                "personType": doc.person_type,
                "personName": doc.person_name,
                "alreadyRecorded": True,
            },
            "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
        }
        already_recorded = True

if not already_recorded:
    person_name = clean("person_name", 140)
    employee = clean("employee", 140)
    employee_name = None
    if employee:
        employee_row = frappe.db.get_value(
            "Employee",
            employee,
            ["employee_name", "employment_type", "status"],
            as_dict=True,
        )
        if not employee_row:
            frappe.throw("The selected employee was not found.")
        if employee_row.get("status") != "Active":
            frappe.throw("The selected employee is not active.")
        employee_name = employee_row.get("employee_name") or employee
        if person_type == "Casual" and employee_row.get("employment_type") != "Casual":
            frappe.throw("Choose a casual employee from the system.")
        if person_type == "Staff" and employee_row.get("employment_type") == "Casual":
            frappe.throw("Choose a staff employee, not a casual.")

    supplier = clean("supplier", 140)
    supplier_name = None
    supplier_group = None
    if supplier:
        supplier_row = frappe.db.get_value(
            "Supplier",
            supplier,
            ["supplier_name", "supplier_group"],
            as_dict=True,
        )
        if not supplier_row:
            frappe.throw("The selected supplier was not found.")
        supplier_name = supplier_row.get("supplier_name") or supplier
        supplier_group = supplier_row.get("supplier_group")

    purchase_order = clean("purchase_order", 140)
    if purchase_order:
        po_supplier = frappe.db.get_value("Purchase Order", purchase_order, "supplier")
        if not po_supplier:
            frappe.throw("The selected purchase order was not found.")
        if supplier and supplier != po_supplier:
            frappe.throw("The purchase order belongs to a different supplier.")
        supplier = po_supplier
        supplier_name = frappe.db.get_value("Supplier", supplier, "supplier_name") or supplier
        supplier_group = frappe.db.get_value("Supplier", supplier, "supplier_group")

    vehicle = clean("vehicle", 140)
    vehicle_no = clean("vehicle_registration", 40)
    if vehicle:
        plate = frappe.db.get_value("Vehicle", vehicle, "license_plate")
        if not plate:
            frappe.throw("The selected vehicle was not found.")
        if not vehicle_no:
            vehicle_no = plate

    delivery_note = clean("delivery_note", 140)
    delivery_note_name = None
    project = clean("project", 140)
    project_name = None
    if delivery_note:
        delivery_note_name = (
            frappe.db.get_value("Delivery Note", delivery_note, "customer_name")
            or delivery_note
        )
        if not project:
            project = frappe.db.get_value("Delivery Note", delivery_note, "project") or None
    if project:
        project_name = frappe.db.get_value("Project", project, "project_name") or project

    visit_purpose = clean("visit_purpose", 140)
    contractor_service = clean("contractor_service", 140)
    supplier_activity = clean("supplier_activity", 140)
    payment_mode = clean("payment_mode", 140)
    driver_name = clean("driver_name", 140)
    destination = clean("destination", 140)
    mileage = frappe.utils.flt(frappe.form_dict.get("mileage"))

    if visit_purpose and not frappe.db.exists("Gate Purpose", visit_purpose):
        frappe.throw("Choose a valid visit purpose.")
    if contractor_service and not frappe.db.exists("Gate Contractor Service", contractor_service):
        frappe.throw("Choose a valid contractor service.")
    if supplier_activity and not frappe.db.exists("Gate Supplier Activity", supplier_activity):
        frappe.throw("Choose a valid supplier activity.")
    if payment_mode and not frappe.db.exists("Gate Payment Mode", payment_mode):
        frappe.throw("Choose a valid payment mode.")

    if person_type == "Visitor":
        require(employee, "Choose the employee the visitor is seeing.")
        require(person_name, "Enter the visitor's name.")
        require(clean("id_number", 80), "Enter the visitor's ID number.")
        require(clean("phone", 40), "Enter the visitor's phone number.")
        require(visit_purpose, "Choose the purpose of the visit.")
    elif person_type == "Casual":
        require(employee, "Search for and choose the casual employee.")
        person_name = employee_name
    elif person_type == "Staff":
        require(employee, "Search for and choose the staff employee.")
        person_name = employee_name
    elif person_type == "Company Vehicle":
        require(driver_name, "Enter the driver's name.")
        if not vehicle and not vehicle_no:
            frappe.throw("Choose a vehicle or enter its registration number.")
        require(visit_purpose, "Choose the purpose of the trip.")
        require(destination, "Enter the destination.")
        if mileage < 0:
            frappe.throw("Mileage cannot be negative.")
        person_name = driver_name
    elif person_type == "Contractor":
        require(supplier, "Choose the contractor supplier.")
        if supplier_group != "Contractor":
            frappe.throw("Choose a supplier in the Contractor group.")
        require(contractor_service, "Choose the contractor service.")
        require(vehicle_no, "Enter the contractor vehicle registration.")
        require(driver_name, "Enter the contractor driver's name.")
        person_name = driver_name
    elif person_type == "Supplier":
        require(supplier, "Choose the supplier.")
        if supplier_group == "Contractor":
            frappe.throw("Choose the Contractor person type for a contractor supplier.")
        require(person_name, "Enter the person you are checking in.")
        require(supplier_activity, "Choose the supplier activity.")
        require(payment_mode, "Choose the payment mode.")
    else:
        require(person_name, "Enter the person's name.")

    doc = frappe.get_doc(
        {
            "doctype": "Gate Log",
            "naming_series": "GATE-.YYYY.-.#####",
            "gate_time": frappe.utils.now_datetime(),
            "direction": direction,
            "person_type": person_type,
            "person_name": person_name,
            "company": clean("company", 140),
            "phone": clean("phone", 40),
            "id_number": clean("id_number", 80),
            "employee": employee,
            "employee_name": employee_name,
            "supplier": supplier,
            "supplier_name": supplier_name,
            "purchase_order": purchase_order if person_type == "Supplier" else None,
            "delivery_note": delivery_note if person_type in ("Supplier", "Company Vehicle") else None,
            "delivery_note_name": delivery_note_name,
            "project": project,
            "project_name": project_name,
            "vehicle": vehicle,
            "vehicle_no": vehicle_no,
            "vehicle_registration": vehicle_no,
            "driver_name": driver_name,
            "visit_purpose": visit_purpose,
            "contractor_service": contractor_service if person_type == "Contractor" else None,
            "supplier_activity": supplier_activity if person_type == "Supplier" else None,
            "payment_mode": payment_mode if person_type == "Supplier" else None,
            "destination": destination if person_type == "Company Vehicle" else None,
            "mileage": mileage if person_type == "Company Vehicle" else 0,
            "purpose": visit_purpose or contractor_service or supplier_activity or clean("purpose", 500),
            "items": clean("items", 500),
            "notes": clean("notes", 500),
            "security_officer": user,
            "client_id": client_id,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()

    frappe.flags.result = {
        "ok": True,
        "data": {
            "id": doc.name,
            "gateTime": str(doc.gate_time) if doc.gate_time else None,
            "direction": doc.direction,
            "personType": doc.person_type,
            "personName": doc.person_name,
            "alreadyRecorded": False,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
