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


if not frappe.db.exists("DocType", "Breakage"):
    frappe.throw("Breakages are not available on this site.")

is_manager = has_role(MANAGER_ROLES)
if not is_manager:
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    leader_rows = frappe.get_all(
        "Event Crew Member",
        filters={"parenttype": "Project", "employee": caller.get("name"), "is_team_leader": 1},
        fields=["parent"],
    )
    leader_projects = []
    for row in leader_rows:
        if row.get("parent"):
            leader_projects.append(row.get("parent"))
    if not leader_projects and not has_role(("Administrator",)):
        frappe.throw("Not permitted.")

event_filter = (frappe.form_dict.get("event") or "").strip()
status_filter = (frappe.form_dict.get("status") or "all").strip()

filters = {}
if is_manager:
    if event_filter:
        filters["project"] = event_filter
    if status_filter in ("Pending", "Approved", "Partially Deducted", "Deducted", "Charged", "Rejected"):
        filters["status"] = status_filter
else:
    # Team leaders see breakages on events they lead or that they recorded.
    if event_filter:
        if event_filter not in leader_projects:
            frappe.throw("Not permitted.")
        filters["project"] = event_filter
    else:
        filters["project"] = ["in", leader_projects] if leader_projects else ["in", ["-" ]]
    if status_filter in ("Pending", "Approved", "Partially Deducted", "Deducted", "Charged", "Rejected"):
        filters["status"] = status_filter

rows = frappe.get_all(
    "Breakage",
    filters=filters,
    fields=[
        "name",
        "breakage_type",
        "employee",
        "employee_name",
        "outsider_name",
        "outsider_company",
        "customer",
        "customer_name",
        "sales_invoice",
        "project",
        "project_name",
        "item",
        "item_name",
        "qty",
        "rate",
        "breakage_date",
        "amount",
        "deducted_amount",
        "description",
        "photo",
        "status",
        "recorded_by",
        "approved_by",
        "decision_note",
        "salary_slip",
    ],
    order_by="breakage_date desc, creation desc",
    limit_page_length=200,
)

data = []
for row in rows:
    amount = frappe.utils.flt(row.get("amount"))
    deducted = frappe.utils.flt(row.get("deducted_amount"))
    data.append(
        {
            "id": row.get("name"),
            "breakageType": row.get("breakage_type"),
            "employee": row.get("employee"),
            "employeeName": row.get("employee_name"),
            "outsiderName": row.get("outsider_name"),
            "outsiderCompany": row.get("outsider_company"),
            "customer": row.get("customer"),
            "customerName": row.get("customer_name"),
            "salesInvoice": row.get("sales_invoice"),
            "project": row.get("project"),
            "projectName": row.get("project_name"),
            "item": row.get("item"),
            "itemName": row.get("item_name"),
            "qty": frappe.utils.flt(row.get("qty")) if row.get("qty") is not None else 1,
            "rate": frappe.utils.flt(row.get("rate")),
            "date": str(row.get("breakage_date")) if row.get("breakage_date") else None,
            "amount": amount,
            "deductedAmount": deducted,
            "outstanding": max(0, amount - deducted),
            "description": row.get("description"),
            "photo": row.get("photo"),
            "status": row.get("status"),
            "recordedBy": row.get("recorded_by"),
            "approvedBy": row.get("approved_by"),
            "decisionNote": row.get("decision_note"),
            "salarySlip": row.get("salary_slip"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
