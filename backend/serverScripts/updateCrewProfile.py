MANAGER_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Event Manager",
    "Wayfarer Event Manager",
    "HR Manager",
    "HR User",
)
EMAIL_DOMAIN = "wayfarer.co.ke"

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)


def has_role(names):
    if user == "Administrator":
        return True
    for row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if row.get("role") in names:
            return True
    return False


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


def normalize_phone(raw):
    digits = ""
    for character in str(raw or ""):
        if character >= "0" and character <= "9":
            digits = digits + character
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("2540"):
        digits = "254" + digits[4:]
    if digits.startswith("254"):
        local = digits[3:]
    elif digits.startswith("0"):
        local = digits[1:]
    else:
        local = digits
    if len(local) != 9:
        return None
    if local[0] not in ("7", "1"):
        return None
    return "+254" + local


def split_name(raw):
    full = " ".join(raw.split())
    words = full.split(" ")
    if len(words) < 2:
        return None
    for word in words:
        cleaned = word.replace("'", "").replace("-", "").replace(".", "")
        if not cleaned:
            return None
        if not cleaned.isalpha():
            return None
    return {"first": words[0], "last": " ".join(words[1:]), "full": full}


def valid_id(value):
    if len(value) < 7 or len(value) > 8:
        return False
    for character in value:
        if character < "0" or character > "9":
            return False
    return True


def session_employee():
    return frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employee_name", "employment_type", "status"],
        as_dict=True,
    )


def leads_event_with(leader_id, target_id):
    leader_rows = frappe.get_all(
        "Event Crew Member",
        filters={"parenttype": "Project", "employee": leader_id, "is_team_leader": 1},
        fields=["parent"],
    )
    for row in leader_rows:
        if frappe.db.exists(
            "Event Crew Member",
            {"parent": row.get("parent"), "parenttype": "Project", "employee": target_id},
        ):
            return True
    return False


def make_user(first_name, last_name, digits, mobile):
    email = digits + "@" + EMAIL_DOMAIN
    payload = {
        "doctype": "User",
        "email": email,
        "first_name": first_name,
        "last_name": last_name,
        "enabled": 1,
        "user_type": "System User",
        "send_welcome_email": 0,
        "username": digits,
        "mobile_no": mobile,
        "custom_must_change_password": 1,
        "new_password": digits,
    }
    if frappe.db.exists("Role Profile", "Casual"):
        payload["role_profile_name"] = "Casual"
    new_user = frappe.get_doc(payload)
    new_user.append("roles", {"role": "Casual"})
    new_user.append("roles", {"role": "Employee"})
    new_user.flags.ignore_permissions = True
    frappe.flags.in_import = True
    try:
        new_user.insert()
    finally:
        frappe.flags.in_import = False
    return new_user.name


def ensure_employee_role(user_name):
    linked = frappe.get_doc("User", user_name)
    has_employee = False
    for row in linked.roles:
        if row.role == "Employee":
            has_employee = True
    if not has_employee:
        linked.append("roles", {"role": "Employee"})
        linked.flags.ignore_permissions = True
        linked.save()


def profile_payload(doc):
    photo = doc.get("image") or None
    return {
        "id": doc.get("name"),
        "name": doc.get("employee_name") or doc.get("name"),
        "firstName": doc.get("first_name"),
        "lastName": doc.get("last_name"),
        "status": doc.get("status"),
        "employmentType": doc.get("employment_type") or "Casual",
        "phone": doc.get("cell_number"),
        "idNumber": doc.get("custom_id_number"),
        "photo": photo,
        "hasPhoto": bool(photo),
        "hasAccount": bool(doc.get("user_id")),
        "userId": doc.get("user_id"),
    }


employee_id = clean("id", 140)
if not employee_id:
    frappe.throw("Choose a person.")

target = frappe.db.get_value(
    "Employee",
    employee_id,
    [
        "name",
        "employee_name",
        "first_name",
        "last_name",
        "status",
        "employment_type",
        "cell_number",
        "custom_id_number",
        "image",
        "user_id",
    ],
    as_dict=True,
)
if not target:
    frappe.throw("Person not found.")

is_manager = has_role(MANAGER_ROLES)
if not is_manager:
    caller = session_employee()
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if target.get("employment_type") != "Casual":
        frappe.throw("Team leaders can only edit casual crew.")
    if not leads_event_with(caller.get("name"), employee_id):
        frappe.throw("Not permitted.")

full_name = split_name(clean("name", 140))
if not full_name:
    frappe.throw("Enter the person's full name with at least two names.")

phone = normalize_phone(clean("phone", 40))
if not phone:
    frappe.throw("Enter a valid Kenyan mobile phone number.")

id_number = clean("id_number", 20)
if not valid_id(id_number):
    frappe.throw("Enter a valid Kenyan ID number (7 or 8 digits).")

duplicate_id = frappe.get_all(
    "Employee",
    filters={"custom_id_number": id_number, "name": ["!=", employee_id]},
    fields=["name", "employee_name"],
    limit_page_length=1,
)
if duplicate_id:
    frappe.throw(
        "A person with this ID number already exists: "
        + str(duplicate_id[0].get("employee_name") or duplicate_id[0].get("name"))
        + "."
    )

digits = phone[1:]
email = digits + "@" + EMAIL_DOMAIN
user_name = target.get("user_id")
conflict = frappe.db.get_value("User", {"username": digits}, "name")
if conflict and conflict != user_name:
    frappe.throw("Another account already uses this phone number.")
if not user_name and frappe.db.exists("User", email):
    frappe.throw("Another account already uses this phone number.")

doc = frappe.get_doc("Employee", employee_id)
old_phone = normalize_phone(doc.get("cell_number"))
doc.first_name = full_name["first"]
doc.last_name = full_name["last"]
doc.employee_name = full_name["full"]
doc.cell_number = phone
doc.custom_id_number = id_number
new_image = clean("image", 500)
if new_image:
    if not new_image.startswith("/files/") and not new_image.startswith("/private/files/") and not new_image.startswith("http"):
        frappe.throw("The photo could not be attached. Take it again.")
    doc.image = new_image
doc.flags.ignore_permissions = True
doc.save()

if user_name:
    linked = frappe.get_doc("User", user_name)
    linked.first_name = full_name["first"]
    linked.last_name = full_name["last"]
    linked.username = digits
    linked.mobile_no = phone
    if old_phone != phone and frappe.utils.cint(linked.get("custom_must_change_password")):
        linked.new_password = digits
    linked.flags.ignore_permissions = True
    linked.save()
    ensure_employee_role(user_name)
elif doc.get("employment_type") == "Casual":
    user_name = make_user(full_name["first"], full_name["last"], digits, phone)
    doc.user_id = user_name
    doc.flags.ignore_permissions = True
    doc.save()
    ensure_employee_role(user_name)

frappe.flags.result = {
    "ok": True,
    "data": profile_payload(doc),
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
