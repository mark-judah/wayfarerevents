ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "HR Manager",
    "HR User",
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

first_name = (frappe.form_dict.get("first_name") or "").strip()
last_name = (frappe.form_dict.get("last_name") or "").strip()
phone = (frappe.form_dict.get("phone") or "").strip()
email = (frappe.form_dict.get("email") or "").strip()
id_number = (frappe.form_dict.get("id_number") or "").strip()
location = (frappe.form_dict.get("location") or "").strip()
next_of_kin = (frappe.form_dict.get("next_of_kin") or "").strip()
next_of_kin_phone = (frappe.form_dict.get("next_of_kin_phone") or "").strip()
gender = (frappe.form_dict.get("gender") or "Other").strip()
dob_raw = (frappe.form_dict.get("date_of_birth") or "").strip()
joining_raw = (frappe.form_dict.get("date_of_joining") or "").strip()
create_user = frappe.utils.cint(frappe.form_dict.get("create_user"))
password = frappe.form_dict.get("password") or ""

if not first_name:
    frappe.throw("Enter the casual's first name.")
if not dob_raw:
    frappe.throw("Enter the casual's date of birth.")
if not joining_raw:
    frappe.throw("Enter the date of joining.")
if not frappe.db.exists("Gender", gender):
    frappe.throw("Choose a valid gender.")

try:
    date_of_birth = str(frappe.utils.getdate(dob_raw))
    date_of_joining = str(frappe.utils.getdate(joining_raw))
except Exception:
    frappe.throw("Enter valid dates for birth and joining.")

if date_of_birth >= date_of_joining:
    frappe.throw("Date of birth must be before the date of joining.")
if date_of_joining > frappe.utils.today():
    frappe.throw("Date of joining cannot be in the future.")

if email and frappe.db.exists("Employee", {"personal_email": email}):
    frappe.throw("An employee with this email already exists.")

if create_user:
    if not email:
        frappe.throw("Enter an email for the user account.")
    if not password or len(password) < 8:
        frappe.throw("Enter a password of at least 8 characters.")
    if frappe.db.exists("User", email):
        frappe.throw("A user account with this email already exists.")
    if not frappe.db.exists("Role", "Casual"):
        frappe.throw("The Casual role is not configured on this site.")

    checker = None
    try:
        checker = frappe.get_attr("frappe.utils.password_strength.test_password_strength")
        strength = checker(password, user_inputs=[first_name, last_name, email])
    except Exception:
        checker = None
        strength = {}
    if checker:
        enabled = frappe.db.get_single_value("System Settings", "enable_password_policy")
        minimum = frappe.utils.cint(
            frappe.db.get_single_value("System Settings", "minimum_password_score")
        )
        score = frappe.utils.cint(strength.get("score"))
        if enabled and (score <= 0 or score < minimum):
            feedback = strength.get("feedback") or {}
            warning = feedback.get("warning") or "Use a few uncommon words, numbers or symbols."
            frappe.throw("Choose a stronger password. " + warning)
    else:
        has_lower = False
        has_upper = False
        has_digit = False
        has_symbol = False
        for character in password:
            if character.islower():
                has_lower = True
            elif character.isupper():
                has_upper = True
            elif character.isdigit():
                has_digit = True
            else:
                has_symbol = True
        classes = frappe.utils.cint(has_lower) + frappe.utils.cint(has_upper) + frappe.utils.cint(has_digit) + frappe.utils.cint(has_symbol)
        if len(password) < 10 or classes < 3:
            frappe.throw("Choose a stronger password with at least 10 characters, mixed case, a number or a symbol.")

companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
company = companies[0].get("name") if companies else None
if not company:
    frappe.throw("No company is configured on this site.")

doc = frappe.new_doc("Employee")
doc.first_name = first_name
if last_name:
    doc.last_name = last_name
doc.gender = gender
doc.date_of_birth = date_of_birth
doc.date_of_joining = date_of_joining
doc.status = "Active"
doc.company = company
doc.employment_type = "Casual"
if phone:
    doc.cell_number = phone
if email:
    doc.personal_email = email
    doc.prefered_email = email
    if frappe.db.exists("User", email):
        doc.user_id = email
employee_meta = frappe.get_meta("Employee")
employee_present = {}
for field in employee_meta.fields:
    employee_present[field.fieldname] = 1
if id_number and "custom_id_number" in employee_present:
    doc.custom_id_number = id_number
if location and "custom_location" in employee_present:
    doc.custom_location = location
if next_of_kin and "custom_next_of_kin" in employee_present:
    doc.custom_next_of_kin = next_of_kin
if next_of_kin_phone and "custom_next_of_kin_phone" in employee_present:
    doc.custom_next_of_kin_phone = next_of_kin_phone
doc.flags.ignore_permissions = True
doc.insert()

user_name = None
if create_user:
    user = frappe.new_doc("User")
    user.email = email
    user.first_name = first_name
    user.last_name = last_name
    user.enabled = 1
    user.user_type = "System User"
    user.send_welcome_email = 0
    user.new_password = password
    if frappe.db.exists("Role Profile", "Casual"):
        user.role_profile_name = "Casual"
    user.append("roles", {"role": "Casual"})
    user.append("roles", {"role": "Employee"})
    user.flags.ignore_permissions = True
    user.insert()
    user_name = user.name
    frappe.db.set_value("Employee", doc.name, "user_id", user_name)

    # Frappe removes the Employee role while the User has no mapped employee;
    # once the link exists, add it back so the account matches the Casual profile.
    user = frappe.get_doc("User", user_name)
    has_employee_role = False
    for role_row in user.roles:
        if role_row.role == "Employee":
            has_employee_role = True
    if not has_employee_role:
        user.append("roles", {"role": "Employee"})
        user.flags.ignore_permissions = True
        user.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.employee_name or first_name,
        "employmentType": doc.employment_type,
        "status": doc.status,
        "company": doc.company,
        "userCreated": bool(create_user),
        "user": user_name,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
