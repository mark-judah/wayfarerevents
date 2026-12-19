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
    "Security Supervisor",
    "Wayfarer Security Supervisor",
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

if not frappe.db.exists("DocType", "Vehicle"):
    frappe.throw("Vehicles are not configured on this site.")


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
    if frappe.db.exists("DocType", "Plate Format"):
        formats = frappe.get_all(
            "Plate Format",
            filters={"enabled": 1},
            fields=["format_name", "pattern"],
            limit_page_length=50,
        )
        for record in formats:
            if match_pattern(plate, record.get("pattern")):
                return plate
        return None
    return plate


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


vehicle_id = clean("id", 140)
vehicle_type = clean("vehicle_type", 140)
if not vehicle_type:
    frappe.throw("Choose the vehicle type.")
if not frappe.db.exists("Vehicle Type", vehicle_type):
    frappe.throw("Choose a valid vehicle type.")

make = clean("make", 140) or "Not recorded"
model = clean("model", 140) or "Not recorded"

if vehicle_id:
    if not frappe.db.exists("Vehicle", vehicle_id):
        frappe.throw("Vehicle not found.")
    doc = frappe.get_doc("Vehicle", vehicle_id)
    stored_plate = normalize_plate(doc.get("license_plate") or doc.name)
    raw_plate = clean("license_plate", 40)
    if raw_plate and normalize_plate(raw_plate) != stored_plate:
        frappe.throw("The number plate cannot be changed. Create a new vehicle instead.")
    doc.custom_vehicle_type = vehicle_type
    doc.make = make
    doc.model = model
    doc.flags.ignore_permissions = True
    doc.save()
else:
    raw_plate = clean("license_plate", 40)
    if not raw_plate:
        frappe.throw("Enter the number plate.")
    plate = validate_plate(raw_plate)
    if not plate:
        frappe.throw("Enter a valid number plate (for example KDA 123A or KAA 123).")
    existing = frappe.get_all(
        "Vehicle",
        fields=["name", "license_plate"],
        limit_page_length=0,
    )
    for row in existing:
        existing_plate = normalize_plate(row.get("license_plate") or row.get("name"))
        if existing_plate == plate:
            frappe.throw(
                "A vehicle with number plate "
                + plate
                + " already exists: "
                + str(row.get("name"))
            )
    defaults = get_vehicle_defaults()
    payload = {
        "doctype": "Vehicle",
        "license_plate": plate,
        "custom_vehicle_type": vehicle_type,
        "make": make,
        "model": model,
        "last_odometer": defaults["last_odometer"],
        "fuel_type": defaults["fuel_type"],
    }
    if defaults.get("uom"):
        payload["uom"] = defaults["uom"]
    doc = frappe.get_doc(payload)
    doc.flags.ignore_permissions = True
    doc.insert()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "plate": doc.get("license_plate") or doc.name,
        "vehicleType": doc.get("custom_vehicle_type"),
        "make": doc.get("make"),
        "model": doc.get("model"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
