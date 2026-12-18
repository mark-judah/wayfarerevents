MANAGER_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "HR Manager",
)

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


is_manager = has_role(MANAGER_ROLES)
breakage_type = clean("breakage_type", 20) or "Internal"
if breakage_type not in ("Internal", "External", "Customer"):
    frappe.throw("Choose Internal, External or Customer for the breakage type.")

project = clean("project", 140)
employee_id = clean("employee", 140)
if project and not frappe.db.exists("Project", project):
    frappe.throw("Event not found.")
if not is_manager:
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Only a Project Manager or team leader can record breakages.")
    if not project:
        frappe.throw("Choose the event this breakage belongs to.")
    if not frappe.db.exists(
        "Event Crew Member",
        {
            "parent": project,
            "parenttype": "Project",
            "employee": caller.get("name"),
            "is_team_leader": 1,
        },
    ):
        frappe.throw("Only the team leader for this event can record its breakages.")

employee_name = None
outsider_name = clean("outsider_name", 140)
outsider_company = clean("outsider_company", 140)
customer_id = clean("customer", 140)
customer_name = None
if breakage_type == "Internal":
    if not employee_id:
        frappe.throw("Choose the casual who caused the breakage.")
    employee_row = frappe.db.get_value(
        "Employee",
        employee_id,
        ["name", "employee_name", "status", "employment_type"],
        as_dict=True,
    )
    if not employee_row:
        frappe.throw("The selected casual was not found.")
    if employee_row.get("employment_type") != "Casual":
        frappe.throw("Internal breakages are deducted from casual crew pay.")
    if project and not frappe.db.exists(
        "Event Crew Member",
        {"parent": project, "parenttype": "Project", "employee": employee_id},
    ):
        frappe.throw("That casual is not on this event's team.")
    employee_name = employee_row.get("employee_name") or employee_id
    if not is_manager and project:
        pass
elif breakage_type == "External":
    if not outsider_name:
        frappe.throw("Enter the name of the person or company outside the company.")
    employee_id = None
else:
    if not is_manager:
        frappe.throw("Only a Project Manager can record a customer breakage.")
    if not customer_id:
        frappe.throw("Choose the customer.")
    customer_row = frappe.db.get_value(
        "Customer",
        customer_id,
        ["name", "customer_name", "disabled"],
        as_dict=True,
    )
    if not customer_row:
        frappe.throw("Customer not found.")
    if customer_row.get("disabled"):
        frappe.throw("That customer is disabled.")
    customer_name = customer_row.get("customer_name") or customer_id
    employee_id = None
    outsider_name = ""
    outsider_company = ""

item_code = clean("item", 140)
if not item_code:
    frappe.throw("Choose the ERP item that was broken.")
item_row = frappe.db.get_value(
    "Item",
    item_code,
    ["item_name", "standard_rate", "stock_uom", "disabled"],
    as_dict=True,
)
if not item_row:
    frappe.throw("The selected item was not found in ERP.")
if frappe.utils.cint(item_row.get("disabled")):
    frappe.throw("That item is disabled.")
item_name = item_row.get("item_name") or item_code

qty = frappe.utils.flt(frappe.form_dict.get("qty") or 1)
if qty <= 0:
    frappe.throw("Enter a quantity greater than zero.")
if qty > 100000:
    frappe.throw("That quantity is too large for a single breakage.")

rate_raw = frappe.form_dict.get("rate")
if rate_raw in (None, ""):
    rate = frappe.utils.flt(item_row.get("standard_rate"))
else:
    rate = frappe.utils.flt(rate_raw)
if rate < 0:
    frappe.throw("Enter a valid rate.")
if rate <= 0:
    frappe.throw("Enter a rate greater than zero for this item.")

amount = qty * rate
if amount <= 0:
    frappe.throw("Enter a breakage amount greater than zero.")
if amount > 10000000:
    frappe.throw("That amount is too large for a single breakage.")

date_text = clean("breakage_date", 20) or frappe.utils.today()
try:
    breakage_date = str(frappe.utils.getdate(date_text))
except Exception:
    frappe.throw("Enter a valid breakage date.")
if breakage_date > frappe.utils.today():
    frappe.throw("The breakage date cannot be in the future.")

project_name = None
if project:
    project_name = frappe.db.get_value("Project", project, "project_name") or project

photo = clean("photo", 500) or None
description = clean("description", 500) or None

doc = frappe.get_doc(
    {
        "doctype": "Breakage",
        "naming_series": "BRK-.YYYY.-.#####",
        "breakage_type": breakage_type,
        "employee": employee_id,
        "employee_name": employee_name,
        "outsider_name": outsider_name or None,
        "outsider_company": outsider_company or None,
        "customer": customer_id if breakage_type == "Customer" else None,
        "customer_name": customer_name,
        "project": project or None,
        "project_name": project_name,
        "breakage_date": breakage_date,
        "item": item_code,
        "item_name": item_name,
        "qty": qty,
        "rate": rate,
        "amount": amount,
        "description": description,
        "photo": photo,
        "status": "Pending",
        "deducted_amount": 0,
        "recorded_by": user,
    }
)
doc.flags.ignore_permissions = True
doc.insert()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "breakageType": doc.breakage_type,
        "employee": doc.employee,
        "employeeName": doc.employee_name,
        "outsiderName": doc.outsider_name,
        "customer": doc.get("customer"),
        "customerName": doc.get("customer_name"),
        "project": doc.project,
        "item": doc.get("item"),
        "itemName": doc.get("item_name"),
        "qty": frappe.utils.flt(doc.get("qty")),
        "rate": frappe.utils.flt(doc.get("rate")),
        "amount": frappe.utils.flt(doc.amount),
        "status": doc.status,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
