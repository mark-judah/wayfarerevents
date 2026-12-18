ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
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
    frappe.throw("Only a Project Manager can charge a customer breakage.")

breakage_id = (frappe.form_dict.get("id") or "").strip()
if not breakage_id:
    frappe.throw("Choose a breakage.")
if not frappe.db.exists("Breakage", breakage_id):
    frappe.throw("Breakage not found.")

breakage = frappe.get_doc("Breakage", breakage_id)
if breakage.get("breakage_type") != "Customer":
    frappe.throw("Only customer breakages can be charged to a customer.")
if breakage.get("status") != "Approved":
    frappe.throw("Approve this breakage before charging the customer.")
if breakage.get("sales_invoice"):
    frappe.throw("This breakage has already been charged: " + str(breakage.get("sales_invoice")))

customer = breakage.get("customer")
if not customer or not frappe.db.exists("Customer", customer):
    frappe.throw("The customer on this breakage was not found.")
customer_row = frappe.db.get_value(
    "Customer", customer, ["customer_name", "disabled"], as_dict=True
)
if customer_row and customer_row.get("disabled"):
    frappe.throw("That customer is disabled.")

amount = frappe.utils.flt(breakage.get("amount"))
if amount <= 0:
    frappe.throw("Enter a breakage amount greater than zero.")

broken_item = breakage.get("item")
item_code = broken_item or "BREAKAGE-RECOVERY"
if not frappe.db.exists("Item", item_code):
    frappe.throw("The item on this breakage was not found in ERP.")
item_row = frappe.db.get_value(
    "Item", item_code, ["item_name", "stock_uom", "disabled"], as_dict=True
)
if item_row and item_row.get("disabled"):
    frappe.throw("The item on this breakage is disabled.")
invoice_qty = 1
invoice_rate = amount
if broken_item:
    invoice_qty = frappe.utils.flt(breakage.get("qty")) or 1
    if invoice_qty <= 0:
        invoice_qty = 1
    invoice_rate = frappe.utils.flt(breakage.get("rate"))
    if invoice_rate <= 0:
        invoice_rate = amount / invoice_qty

project_id = breakage.get("project") or ""
project = None
if project_id:
    project = frappe.db.get_value(
        "Project",
        project_id,
        ["name", "project_name", "company", "cost_center", "customer"],
        as_dict=True,
    )
    if not project:
        frappe.throw("Event not found.")
    if project.get("customer") and project.get("customer") != customer:
        frappe.throw("This event belongs to a different customer.")

company = (project.get("company") if project else None) or "Warefarer Company Limited"
if not frappe.db.exists("Company", company):
    companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
    if not companies:
        frappe.throw("No company is configured on this site.")
    company = companies[0].get("name")
company_row = frappe.db.get_value(
    "Company",
    company,
    ["default_currency", "default_receivable_account"],
    as_dict=True,
)
currency = (company_row.get("default_currency") if company_row else None) or "KES"
receivable = company_row.get("default_receivable_account") if company_row else None
if not receivable:
    receivable = "Debtors - WCL"

posting_date = frappe.utils.today()
cost_center = project.get("cost_center") if project else None
uom = (item_row.get("stock_uom") if item_row else None) or "Nos"
description = breakage.get("description") or "Customer breakage recovery"
if breakage.get("project_name"):
    description = description + " (" + str(breakage.get("project_name")) + ")"

doc = frappe.get_doc(
    {
        "doctype": "Sales Invoice",
        "naming_series": "ACC-SINV-.YYYY.-",
        "customer": customer,
        "company": company,
        "posting_date": posting_date,
        "due_date": posting_date,
        "debit_to": receivable,
        "currency": currency,
        "conversion_rate": 1,
        "selling_price_list": "Standard Selling"
        if frappe.db.exists("Price List", "Standard Selling")
        else None,
        "price_list_currency": currency,
        "plc_conversion_rate": 1,
        "ignore_pricing_rule": 1,
        "update_stock": 0,
        "project": project_id or None,
        "cost_center": cost_center,
        "remarks": "Breakage " + breakage.name + " charged to customer",
        "items": [
            {
                "item_code": item_code,
                "item_name": item_row.get("item_name") if item_row else item_code,
                "description": description[:500],
                "qty": invoice_qty,
                "rate": invoice_rate,
                "uom": uom,
                "stock_uom": uom,
                "conversion_factor": 1,
                "cost_center": cost_center,
            }
        ],
    }
)
doc.flags.ignore_permissions = True
doc.insert()
doc.submit()

breakage.sales_invoice = doc.name
breakage.status = "Charged"
breakage.flags.ignore_permissions = True
breakage.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "customer": customer,
        "customerName": customer_row.get("customer_name") if customer_row else customer,
        "amount": amount,
        "grandTotal": frappe.utils.flt(doc.grand_total),
        "status": breakage.status,
        "salesInvoice": doc.name,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
