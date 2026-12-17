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


plate = normalize_plate(frappe.form_dict.get("plate"))
matched_format = None
if plate:
    formats = frappe.get_all(
        "Plate Format",
        filters={"enabled": 1},
        fields=["format_name", "pattern"],
        limit_page_length=50,
    )
    for record in formats:
        if match_pattern(plate, record.get("pattern")):
            matched_format = record.get("format_name")
            break

vehicle = None
if plate and matched_format:
    rows = frappe.get_all(
        "Vehicle",
        filters={"license_plate": plate},
        fields=["name", "license_plate", "custom_vehicle_type"],
        limit_page_length=1,
    )
    if rows:
        row = rows[0]
        vehicle = {
            "id": row.get("name"),
            "plate": row.get("license_plate"),
            "vehicleType": row.get("custom_vehicle_type"),
        }

frappe.flags.result = {
    "ok": True,
    "data": {
        "plate": plate or None,
        "valid": bool(matched_format),
        "format": matched_format,
        "vehicle": vehicle,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
