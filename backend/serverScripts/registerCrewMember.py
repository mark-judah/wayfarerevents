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


def is_team_leader(employee_id, event_id):
    if not employee_id or not event_id:
        return False
    return bool(
        frappe.db.exists(
            "Event Crew Member",
            {
                "parent": event_id,
                "parenttype": "Project",
                "employee": employee_id,
                "is_team_leader": 1,
            },
        )
    )


def make_user(first_name, last_name, digits, mobile):
    email = digits + "@" + EMAIL_DOMAIN
    if frappe.db.exists("User", email) or frappe.db.exists("User", {"username": digits}):
        frappe.throw("An account already exists for this phone number.")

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


def assign_to_event(project, employee_id, employee_name):
    for row in project.get("custom_event_crew") or []:
        if row.get("employee") == employee_id:
            return False
    project.append(
        "custom_event_crew",
        {
            "employee": employee_id,
            "employee_name": employee_name,
            "role": "",
            "days": 1,
            "rate": 0,
            "amount": 0,
            "is_team_leader": 0,
        },
    )
    project.flags.ignore_permissions = True
    project.flags.ignore_mandatory = True
    project.save()
    return True


is_manager = has_role(MANAGER_ROLES)
event_id = clean("event", 140)
if not event_id and not is_manager:
    frappe.throw("Choose the event this person is joining.")

if event_id and not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

if not is_manager:
    caller = session_employee()
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if not is_team_leader(caller.get("name"), event_id):
        frappe.throw("Only a team leader for this event can register crew.")

full_name = split_name(clean("name", 140) or clean("full_name", 140))
if not full_name:
    frappe.throw("Enter the person's full name with at least two names.")

phone = normalize_phone(clean("phone", 40))
if not phone:
    frappe.throw("Enter a valid Kenyan mobile phone number.")

id_number = clean("id_number", 20)
if not valid_id(id_number):
    frappe.throw("Enter a valid Kenyan ID number (7 or 8 digits).")

image = clean("image", 500)
if not image:
    frappe.throw("Take the person's photo before saving.")
if not image.startswith("/files/") and not image.startswith("/private/files/") and not image.startswith("http"):
    frappe.throw("The photo could not be attached. Take it again.")

existing = frappe.get_all(
    "Employee",
    filters={"custom_id_number": id_number},
    fields=["name", "employee_name"],
    limit_page_length=1,
)
if existing:
    frappe.throw(
        "A person with this ID number already exists: "
        + str(existing[0].get("employee_name") or existing[0].get("name"))
        + ". View their profile instead of registering again."
    )

companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
if not companies:
    frappe.throw("No company is configured on this site.")
company = companies[0].get("name")

digits = phone[1:]
email = digits + "@" + EMAIL_DOMAIN
if frappe.db.exists("User", email) or frappe.db.exists("User", {"username": digits}):
    frappe.throw("An account already exists for this phone number.")

today = frappe.utils.today()
employee_doc = frappe.get_doc(
    {
        "doctype": "Employee",
        "first_name": full_name["first"],
        "last_name": full_name["last"],
        "employee_name": full_name["full"],
        "gender": "Prefer not to say",
        "date_of_birth": "1900-01-01",
        "date_of_joining": today,
        "status": "Active",
        "company": company,
        "employment_type": "Casual",
        "cell_number": phone,
        "custom_id_number": id_number,
        "image": image,
    }
)
employee_doc.flags.ignore_permissions = True
employee_doc.insert()

user_name = make_user(full_name["first"], full_name["last"], digits, phone)
employee_doc.user_id = user_name
employee_doc.flags.ignore_permissions = True
employee_doc.save()
ensure_employee_role(user_name)

assigned = False
if event_id:
    project = frappe.get_doc("Project", event_id)
    assigned = assign_to_event(project, employee_doc.name, full_name["full"])

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": employee_doc.name,
        "name": full_name["full"],
        "employmentType": "Casual",
        "phone": phone,
        "idNumber": id_number,
        "photo": image,
        "userId": user_name,
        "username": digits,
        "event": event_id or None,
        "eventAssigned": assigned,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
