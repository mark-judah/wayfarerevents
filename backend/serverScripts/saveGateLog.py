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
VALID_ID_TYPES = ("National ID", "Passport", "Alien ID", "Other")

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
    frappe.throw("Only security staff or the Project Manager can record gate entries.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value or None


def require(value, message):
    if not value:
        frappe.throw(message)
    return value


def to_bool(value):
    if value is True:
        return True
    if value in (1, "1", "true", "True", "yes"):
        return True
    return False


def split_person_name(raw):
    full = " ".join(str(raw or "").split())
    words = full.split(" ")
    if len(words) < 2:
        return None
    for word in words:
        cleaned = word.replace("'", "").replace("-", "").replace(".", "")
        if not cleaned:
            return None
        if not cleaned.isalpha():
            return None
    return full


def normalize_plate(raw):
    plate = ""
    for character in str(raw or "").upper():
        if (character >= "A" and character <= "Z") or (character >= "0" and character <= "9"):
            plate = plate + character
    return plate


def match_pattern(plate, pattern):
    pattern = str(pattern or "").upper()
    if pattern.startswith("PREFIX:"):
        prefixes = pattern[7:].split(",")
        for prefix in prefixes:
            prefix = prefix.strip()
            if prefix and plate.startswith(prefix):
                return True
        return False
    if pattern == "FREE":
        if len(plate) < 3 or len(plate) > 12:
            return False
        for character in plate:
            if not ((character >= "A" and character <= "Z") or (character >= "0" and character <= "9")):
                return False
        return True
    if len(plate) != len(pattern):
        return False
    for index in range(len(plate)):
        expected = pattern[index]
        actual = plate[index]
        if expected == "L":
            if not (actual >= "A" and actual <= "Z"):
                return False
        elif expected == "N":
            if not (actual >= "0" and actual <= "9"):
                return False
        elif expected == "X":
            if not ((actual >= "A" and actual <= "Z") or (actual >= "0" and actual <= "9")):
                return False
        else:
            if actual != expected:
                return False
    return True


def validate_plate(raw):
    plate = normalize_plate(raw)
    if not plate:
        return None
    formats = frappe.get_all(
        "Plate Format",
        filters={"enabled": 1},
        fields=["format_name", "pattern"],
        limit_page_length=50,
    )
    for record in formats:
        if match_pattern(plate, record.get("pattern")):
            return {"plate": plate, "format": record.get("format_name")}
    return None


def valid_id_number(id_type, value):
    value = (value or "").strip()
    if not value:
        return False
    if id_type == "National ID":
        if len(value) < 7 or len(value) > 8:
            return False
        for character in value:
            if character < "0" or character > "9":
                return False
        return True
    if id_type in ("Passport", "Alien ID"):
        minimum = 6 if id_type == "Passport" else 5
        maximum = 12 if id_type == "Passport" else 15
        if len(value) < minimum or len(value) > maximum:
            return False
        for character in value.upper():
            if not ((character >= "A" and character <= "Z") or (character >= "0" and character <= "9")):
                return False
        return True
    return len(value) >= 2 and len(value) <= 30


def get_vehicle_defaults():
    defaults = {
        "make": "Not recorded",
        "model": "Not recorded",
        "last_odometer": 0,
        "fuel_type": "Petrol",
        "uom": "Nos",
    }
    if not frappe.db.exists("UOM", defaults["uom"]):
        uoms = frappe.get_all("UOM", fields=["name"], limit_page_length=1)
        if uoms:
            defaults["uom"] = uoms[0].get("name")
        else:
            defaults["uom"] = None
    return defaults


def resolve_vehicle(plate_raw, vehicle_type, vehicle_link, required):
    plate_info = None
    if plate_raw:
        plate_info = validate_plate(plate_raw)
        if not plate_info:
            frappe.throw(
                "Enter a valid number plate (for example KDA 123A or KAA 123)."
            )
    elif vehicle_link:
        existing_vehicle = frappe.db.get_value(
            "Vehicle",
            vehicle_link,
            ["name", "license_plate", "custom_vehicle_type"],
            as_dict=True,
        )
        if not existing_vehicle or not existing_vehicle.get("license_plate"):
            frappe.throw("The selected vehicle was not found.")
        plate_info = validate_plate(existing_vehicle.get("license_plate"))
        if not plate_info:
            plate_info = {
                "plate": normalize_plate(existing_vehicle.get("license_plate")),
                "format": "Existing vehicle",
            }
        if not vehicle_type:
            vehicle_type = existing_vehicle.get("custom_vehicle_type")
        vehicle_link = existing_vehicle.get("name")

    if vehicle_type and not frappe.db.exists("Vehicle Type", vehicle_type):
        frappe.throw("Choose a valid vehicle type.")

    if not plate_info:
        if vehicle_type:
            frappe.throw("Enter the number plate for the selected vehicle type.")
        if required:
            frappe.throw("Choose the vehicle type and enter the number plate.")
        return {"vehicle": None, "plate": None, "vehicle_type": None}

    canonical = plate_info.get("plate")
    existing = frappe.get_all(
        "Vehicle",
        filters={"license_plate": canonical},
        fields=["name", "license_plate", "custom_vehicle_type"],
        limit_page_length=1,
    )
    if not vehicle_link and existing:
        vehicle_link = existing[0].get("name")
    if vehicle_link:
        stored = frappe.db.get_value(
            "Vehicle",
            vehicle_link,
            ["name", "license_plate", "custom_vehicle_type"],
            as_dict=True,
        )
        stored_type = stored.get("custom_vehicle_type") if stored else None
        if vehicle_type and stored_type and vehicle_type != stored_type:
            frappe.throw(
                "Plate "
                + canonical
                + " is already registered as "
                + str(stored_type)
                + "."
            )
        if not stored_type and vehicle_type and stored:
            frappe.db.set_value("Vehicle", vehicle_link, "custom_vehicle_type", vehicle_type)
        else:
            vehicle_type = vehicle_type or stored_type
        if not vehicle_type:
            frappe.throw("Choose the vehicle type for plate " + canonical + ".")
        return {
            "vehicle": vehicle_link,
            "plate": canonical,
            "vehicle_type": vehicle_type,
        }

    if not vehicle_type:
        frappe.throw("Choose the vehicle type for plate " + canonical + ".")
    defaults = get_vehicle_defaults()
    payload = {
        "doctype": "Vehicle",
        "license_plate": canonical,
        "custom_vehicle_type": vehicle_type,
        "make": defaults["make"],
        "model": defaults["model"],
        "last_odometer": defaults["last_odometer"],
        "fuel_type": defaults["fuel_type"],
    }
    if defaults.get("uom"):
        payload["uom"] = defaults["uom"]
    vehicle_doc = frappe.get_doc(payload)
    vehicle_doc.flags.ignore_permissions = True
    vehicle_doc.insert()
    return {"vehicle": vehicle_doc.name, "plate": canonical, "vehicle_type": vehicle_type}


def parse_tools(raw_tools, mark_returned):
    if raw_tools in (None, "", []):
        return []
    tools = raw_tools
    if isinstance(raw_tools, str):
        try:
            tools = json.loads(raw_tools)
        except Exception:
            frappe.throw("The tools list is not valid.")
    if not isinstance(tools, list):
        frappe.throw("The tools list is not valid.")
    if len(tools) > 30:
        frappe.throw("Too many tools in one declaration.")
    rows = []
    for item in tools:
        if not isinstance(item, dict):
            continue
        name = str(item.get("item_name") or item.get("name") or "").strip()
        if not name:
            continue
        if len(name) > 100:
            name = name[:100]
        quantity = frappe.utils.flt(item.get("quantity"))
        if quantity <= 0:
            quantity = 1
        returned = 1 if mark_returned or to_bool(item.get("returned")) else 0
        rows.append(
            {
                "doctype": "Gate Log Item",
                "item_name": name,
                "quantity": quantity,
                "returned": returned,
            }
        )
    return rows


def tools_summary(tools):
    parts = []
    for row in tools:
        quantity = frappe.utils.flt(row.get("quantity"))
        quantity_text = str(int(quantity)) if quantity == int(quantity) else str(quantity)
        parts.append(str(row.get("item_name")) + " x " + quantity_text)
    text = ", ".join(parts)
    if len(text) > 500:
        text = text[:500]
    return text or None


def delivery_goods_summary(delivery_note):
    if not delivery_note:
        return None
    rows = frappe.get_all(
        "Delivery Note Item",
        filters={"parent": delivery_note, "parenttype": "Delivery Note"},
        fields=["item_code", "item_name", "qty", "uom", "stock_uom"],
        order_by="idx asc",
        limit_page_length=200,
    )
    parts = []
    for row in rows:
        label = row.get("item_name") or row.get("item_code") or "Item"
        quantity = frappe.utils.flt(row.get("qty"))
        quantity_text = str(int(quantity)) if quantity == int(quantity) else str(quantity)
        uom = row.get("uom") or row.get("stock_uom") or ""
        part = str(label) + " x " + quantity_text
        if uom:
            part = part + " " + str(uom)
        parts.append(part)
    text = ", ".join(parts)
    if len(text) > 500:
        text = text[:500]
    return text or None


def upsert_visitor(person_name, id_type, id_number, phone, company):
    rows = frappe.get_all(
        "Visitor",
        filters={"id_number": id_number},
        fields=["name", "visitor_name", "phone", "company", "id_type"],
        limit_page_length=1,
    )
    if rows:
        visitor = rows[0]
        flags = []
        stored_name = (visitor.get("visitor_name") or "").strip()
        if stored_name.lower() != person_name.lower():
            flags.append("name")
        stored_phone = (visitor.get("phone") or "").strip()
        if phone and stored_phone and stored_phone != phone:
            flags.append("phone")
        flag_text = None
        if flags:
            details = []
            if "name" in flags:
                details.append("registered as " + stored_name)
            if "phone" in flags:
                details.append("registered phone " + stored_phone)
            flag_text = (
                "This ID (" + str(id_number) + ") is already on file: "
                + "; ".join(details)
                + ". Confirm the person's identity."
            )
        return {"visitor": visitor, "flag": flag_text}

    doc = frappe.get_doc(
        {
            "doctype": "Visitor",
            "naming_series": "VIS-.YYYY.-.#####",
            "visitor_name": person_name,
            "id_type": id_type,
            "id_number": id_number,
            "phone": phone or None,
            "company": company or None,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()
    return {
        "visitor": {
            "name": doc.name,
            "visitor_name": person_name,
            "phone": phone,
            "company": company,
            "id_type": id_type,
        },
        "flag": None,
    }


direction = clean("direction", 10)
if direction not in ("In", "Out"):
    frappe.throw("Choose whether the person or vehicle is entering or leaving.")

person_type = clean("person_type", 40)
if frappe.db.exists("DocType", "Gate Person Type"):
    if not person_type or not frappe.db.exists("Gate Person Type", person_type):
        frappe.throw("Choose a valid person type.")
elif person_type not in (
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
                "duplicateFlag": doc.get("duplicate_flag") or None,
                "warnings": [],
                "alreadyRecorded": True,
            },
            "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
        }
        already_recorded = True

if not already_recorded:
    tools_mark_returned = False
    original_doc = None
    is_checkout_copy = direction == "Out" and bool(client_id) and client_id.startswith("checkout-")
    if is_checkout_copy:
        original_name = client_id[len("checkout-"):]
        if frappe.db.exists("Gate Log", original_name):
            original_doc = frappe.get_doc("Gate Log", original_name)
            original_tools = []
            for row in original_doc.get("tools") or []:
                original_tools.append(
                    {
                        "item_name": row.get("item_name"),
                        "quantity": frappe.utils.flt(row.get("quantity")),
                        "returned": 1,
                    }
                )
            if original_tools and not to_bool(frappe.form_dict.get("tools_returned")):
                frappe.throw("Confirm that the tools were returned before checking out.")
            if original_tools:
                tools_mark_returned = True

    person_name = clean("person_name", 140)
    employee = clean("employee", 140)
    employee_name = None
    warnings = []
    if employee:
        employee_row = frappe.db.get_value(
            "Employee",
            employee,
            ["employee_name", "employment_type", "status", "custom_id_number", "image"],
            as_dict=True,
        )
        if not employee_row:
            frappe.throw("The selected employee was not found.")
        if employee_row.get("status") != "Active":
            frappe.throw("The selected employee is not active.")
        employee_name = employee_row.get("employee_name") or employee
        if not (employee_row.get("custom_id_number") or "").strip():
            warnings.append(employee_name + " has no ID number on their profile.")
        if not (employee_row.get("image") or "").strip():
            warnings.append(employee_name + " has no photo on their profile.")
        if person_type == "Casual" and employee_row.get("employment_type") != "Casual":
            frappe.throw("Choose a casual employee from the system.")
        if person_type == "Staff" and employee_row.get("employment_type") == "Casual":
            frappe.throw("Choose a staff employee, not a casual.")

    if original_doc and not person_name:
        person_name = original_doc.get("person_name")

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

    delivery_note = clean("delivery_note", 140)
    delivery_note_name = None
    delivery_goods_confirmed = to_bool(frappe.form_dict.get("delivery_goods_confirmed"))
    project = clean("project", 140)
    project_name = None

    visit_purpose = clean("visit_purpose", 140)
    contractor_service = clean("contractor_service", 140)
    supplier_activity = clean("supplier_activity", 140)
    payment_mode = clean("payment_mode", 140)
    driver_name = clean("driver_name", 140)
    destination = clean("destination", 140)
    mileage = frappe.utils.flt(frappe.form_dict.get("mileage"))

    if original_doc:
        if not clean("phone", 40):
            frappe.form_dict["phone"] = original_doc.get("phone") or ""
        if not clean("company", 140):
            frappe.form_dict["company"] = original_doc.get("company") or ""
        if not visit_purpose:
            visit_purpose = original_doc.get("visit_purpose")
        if not contractor_service:
            contractor_service = original_doc.get("contractor_service")
        if not supplier_activity:
            supplier_activity = original_doc.get("supplier_activity")
        if not payment_mode:
            payment_mode = original_doc.get("payment_mode")
        if not driver_name:
            driver_name = original_doc.get("driver_name")
        if not destination:
            destination = original_doc.get("destination")
        if not supplier:
            supplier = original_doc.get("supplier")
            supplier_name = original_doc.get("supplier_name")
        if not employee:
            employee = original_doc.get("employee")
            employee_name = original_doc.get("employee_name")
        if not project:
            project = original_doc.get("project")
            project_name = original_doc.get("project_name")
        if not delivery_note:
            delivery_note = original_doc.get("delivery_note")
            delivery_note_name = original_doc.get("delivery_note_name")
        if not purchase_order:
            purchase_order = original_doc.get("purchase_order")

    if delivery_note:
        dn_row = frappe.db.get_value(
            "Delivery Note",
            delivery_note,
            ["name", "customer_name", "project", "docstatus"],
            as_dict=True,
        )
        if not dn_row:
            frappe.throw("The selected delivery note was not found.")
        if frappe.utils.cint(dn_row.get("docstatus")) == 2:
            frappe.throw("That delivery note is cancelled.")
        delivery_note_name = dn_row.get("customer_name") or delivery_note
        if not project:
            project = dn_row.get("project") or None
        if original_doc and direction == "Out":
            delivery_goods_confirmed = bool(original_doc.get("delivery_goods_confirmed"))
        elif (
            person_type in ("Supplier", "Company Vehicle")
            and direction == "In"
            and not delivery_goods_confirmed
        ):
            frappe.throw("Confirm the goods on the delivery note before recording arrival.")
    if project:
        project_name = frappe.db.get_value("Project", project, "project_name") or project

    if visit_purpose and not frappe.db.exists("Gate Purpose", visit_purpose):
        frappe.throw("Choose a valid visit purpose.")
    if contractor_service and not frappe.db.exists("Gate Contractor Service", contractor_service):
        frappe.throw("Choose a valid contractor service.")
    if supplier_activity and not frappe.db.exists("Gate Supplier Activity", supplier_activity):
        frappe.throw("Choose a valid supplier activity.")
    if payment_mode and not frappe.db.exists("Gate Payment Mode", payment_mode):
        frappe.throw("Choose a valid payment mode.")

    id_type = clean("id_type", 40)
    if id_type not in VALID_ID_TYPES and id_type:
        frappe.throw("Choose a valid ID type.")
    id_number = clean("id_number", 80)

    vehicle_type_in = clean("vehicle_type", 80)
    plate_raw = clean("vehicle_registration", 40)
    vehicle_link = clean("vehicle", 140)
    if original_doc:
        if not vehicle_type_in:
            vehicle_type_in = original_doc.get("vehicle_type")
        if not plate_raw:
            plate_raw = original_doc.get("vehicle_registration") or original_doc.get("vehicle_no")
        if not vehicle_link:
            vehicle_link = original_doc.get("vehicle")
        if not id_type:
            id_type = original_doc.get("id_type") or "National ID"
        if not id_number:
            id_number = original_doc.get("id_number")
    if not id_type:
        id_type = "National ID"
    if id_type not in VALID_ID_TYPES:
        frappe.throw("Choose a valid ID type.")
    required_vehicle = person_type in ("Company Vehicle", "Contractor")
    vehicle = resolve_vehicle(plate_raw, vehicle_type_in, vehicle_link, required_vehicle)
    vehicle_type = vehicle.get("vehicle_type")
    vehicle_link = vehicle.get("vehicle")
    vehicle_no = vehicle.get("plate")

    if person_type == "Visitor":
        require(employee, "Choose the employee the visitor is seeing.")
        person_name = require(
            split_person_name(person_name),
            "Enter the visitor's full name with at least two names.",
        )
        require(id_number, "Enter the visitor's ID number.")
        if not valid_id_number(id_type, id_number):
            frappe.throw("Enter a valid " + id_type + " number.")
        require(clean("phone", 40), "Enter the visitor's phone number.")
        require(visit_purpose, "Choose the purpose of the visit.")
    elif person_type == "Casual":
        require(employee, "Search for and choose the casual employee.")
        person_name = employee_name
    elif person_type == "Staff":
        require(employee, "Search for and choose the staff employee.")
        person_name = employee_name
    elif person_type == "Company Vehicle":
        driver_name = require(
            split_person_name(driver_name),
            "Enter the driver's full name with at least two names.",
        )
        require(id_number, "Enter the driver's ID number.")
        if not valid_id_number(id_type, id_number):
            frappe.throw("Enter a valid " + id_type + " number.")
        if not vehicle_link or not vehicle_type:
            frappe.throw("Choose the vehicle type and enter the number plate.")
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
        require(id_number, "Enter the contractor driver's ID number.")
        if not valid_id_number(id_type, id_number):
            frappe.throw("Enter a valid " + id_type + " number.")
        if not vehicle_link or not vehicle_type:
            frappe.throw("Choose the vehicle type and enter the contractor vehicle plate.")
        driver_name = require(
            split_person_name(driver_name),
            "Enter the contractor driver's full name with at least two names.",
        )
        person_name = driver_name
    elif person_type == "Supplier":
        require(supplier, "Choose the supplier.")
        if supplier_group == "Contractor":
            frappe.throw("Choose the Contractor person type for a contractor supplier.")
        person_name = require(
            split_person_name(person_name),
            "Enter the supplier person's full name with at least two names.",
        )
        require(id_number, "Enter the person's ID number.")
        if not valid_id_number(id_type, id_number):
            frappe.throw("Enter a valid " + id_type + " number.")
        require(supplier_activity, "Choose the supplier activity.")
        require(payment_mode, "Choose the payment mode.")
    else:
        person_name = require(
            split_person_name(person_name),
            "Enter the person's full name with at least two names.",
        )
        require(id_number, "Enter the person's ID number.")
        if not valid_id_number(id_type, id_number):
            frappe.throw("Enter a valid " + id_type + " number.")
        require(clean("phone", 40), "Enter the person's phone number.")
        require(visit_purpose, "Choose the purpose of the visit.")

    original_tools = []
    if original_doc:
        for row in original_doc.get("tools") or []:
            original_tools.append(
                {
                    "item_name": row.get("item_name"),
                    "quantity": frappe.utils.flt(row.get("quantity")),
                    "returned": 1,
                }
            )
    raw_tools = frappe.form_dict.get("tools")
    if raw_tools in (None, "", []) and original_tools:
        raw_tools = original_tools
    tools = parse_tools(raw_tools, tools_mark_returned)
    if tools and frappe.db.exists("DocType", "Gate Tool"):
        for tool_row in tools:
            tool_name = (tool_row.get("item_name") or "").strip()
            if not tool_name or not frappe.db.exists("Gate Tool", tool_name):
                frappe.throw("Choose a valid tool from the list.")
    if direction == "Out" and is_checkout_copy and original_tools:
        for row in tools:
            row["returned"] = 1

    visitor_link = None
    duplicate_flag = None
    if person_type not in ("Casual", "Staff"):
        visitor_company = clean("company", 140)
        if not visitor_company and person_type == "Supplier":
            visitor_company = supplier_name
        visitor_result = upsert_visitor(
            person_name, id_type, id_number, clean("phone", 40), visitor_company
        )
        visitor = visitor_result.get("visitor")
        duplicate_flag = visitor_result.get("flag")
        visitor_link = visitor.get("name") if visitor else None

    delivery_items_text = delivery_goods_summary(delivery_note)
    items_text = clean("items", 500) or delivery_items_text or tools_summary(tools)

    doc_payload = {
        "doctype": "Gate Log",
        "naming_series": "GATE-.YYYY.-.#####",
        "gate_time": frappe.utils.now_datetime(),
        "direction": direction,
        "person_type": person_type,
        "person_name": person_name,
        "company": clean("company", 140),
        "phone": clean("phone", 40),
        "id_number": id_number or None,
        "id_type": id_type,
        "visitor": visitor_link,
        "duplicate_flag": duplicate_flag,
        "employee": employee,
        "employee_name": employee_name,
        "supplier": supplier,
        "supplier_name": supplier_name,
        "purchase_order": purchase_order if person_type == "Supplier" else None,
        "delivery_note": delivery_note if person_type in ("Supplier", "Company Vehicle") else None,
        "delivery_note_name": delivery_note_name,
        "delivery_goods_confirmed": 1
        if delivery_note
        and person_type in ("Supplier", "Company Vehicle")
        and delivery_goods_confirmed
        else 0,
        "project": project,
        "project_name": project_name,
        "vehicle": vehicle_link,
        "vehicle_type": vehicle_type,
        "vehicle_no": vehicle_no,
        "vehicle_registration": vehicle_no,
        "driver_name": driver_name,
        "visit_purpose": visit_purpose,
        "contractor_service": contractor_service if person_type == "Contractor" else None,
        "supplier_activity": supplier_activity if person_type == "Supplier" else None,
        "payment_mode": payment_mode if person_type == "Supplier" else None,
        "destination": destination if person_type == "Company Vehicle" else None,
        "mileage": mileage if person_type == "Company Vehicle" else 0,
        "purpose": visit_purpose
        or contractor_service
        or supplier_activity
        or clean("purpose", 500),
        "items": items_text,
        "tools": tools,
        "notes": clean("notes", 500),
        "security_officer": user,
        "client_id": client_id,
    }
    doc = frappe.get_doc(doc_payload)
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
            "duplicateFlag": duplicate_flag,
            "warnings": warnings,
            "alreadyRecorded": False,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
