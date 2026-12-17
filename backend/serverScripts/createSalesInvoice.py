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
    "Sales Manager",
    "Sales User",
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


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


def fallback_item():
    if frappe.db.exists("Item", "EVENT-PROD"):
        return "EVENT-PROD"
    rows = frappe.get_all(
        "Item",
        filters={"is_sales_item": 1, "disabled": 0},
        fields=["name"],
        order_by="name asc",
        limit_page_length=1,
    )
    if rows:
        return rows[0].get("name")
    return None


def standard_rate_for(item_code, price_list, uom):
    rates = frappe.get_all(
        "Item Price",
        filters={"item_code": item_code, "price_list": price_list},
        fields=["price_list_rate", "uom"],
        limit_page_length=10,
    )
    chosen = None
    for entry in rates:
        if not uom or entry.get("uom") == uom:
            chosen = entry.get("price_list_rate")
            break
    if chosen is None and rates:
        chosen = rates[0].get("price_list_rate")
    if chosen is None:
        chosen = frappe.db.get_value("Item", item_code, "standard_rate")
    return frappe.utils.flt(chosen)


sales_order_id = clean("sales_order", 140)
so_doc = None
invoice_items = []

if sales_order_id:
    if not frappe.db.exists("Sales Order", sales_order_id):
        frappe.throw("Sales order not found.")
    so_doc = frappe.get_doc("Sales Order", sales_order_id)
    if so_doc.docstatus != 1:
        frappe.throw("Submit the sales order before invoicing it.")
    if so_doc.get("billing_status") == "Fully Billed":
        frappe.throw("This sales order has already been fully invoiced.")
    so_items = so_doc.get("items") or []
    for row in so_items:
        qty = frappe.utils.flt(row.get("qty")) - frappe.utils.flt(row.get("billed_qty"))
        if qty <= 0.0001:
            continue
        invoice_items.append(
            {
                "item_code": row.get("item_code"),
                "item_name": row.get("item_name"),
                "description": row.get("description"),
                "qty": qty,
                "rate": frappe.utils.flt(row.get("rate")),
                "uom": row.get("uom") or row.get("stock_uom"),
                "stock_uom": row.get("stock_uom") or row.get("uom"),
                "conversion_factor": 1,
                "sales_order": so_doc.name,
                "so_detail": row.get("name"),
            }
        )
    if not invoice_items:
        frappe.throw("This sales order has already been invoiced.")
    customer = so_doc.customer
    project_id = clean("project", 140) or so_doc.get("project") or ""
    company = so_doc.get("company")
else:
    customer = clean("customer", 140)
    project_id = clean("project", 140)
    company = None
    raw_items = frappe.form_dict.get("items")
    if isinstance(raw_items, str):
        try:
            items = json.loads(raw_items)
        except Exception:
            frappe.throw("The invoice items are not valid.")
    elif isinstance(raw_items, list):
        items = raw_items
    else:
        items = []
    if not items:
        frappe.throw("Add at least one item to the invoice.")
    if len(items) > 50:
        frappe.throw("Too many lines on one invoice.")
    price_list = "Standard Selling"
    if not frappe.db.exists("Price List", price_list):
        price_list = None
    for line in items:
        if not isinstance(line, dict):
            continue
        item_code = str(line.get("item_code") or line.get("item") or "").strip()
        description = str(line.get("description") or "").strip()
        if not item_code:
            if not description:
                continue
            item_code = fallback_item()
            if not item_code:
                frappe.throw("No sales item is configured on this site.")
        if not frappe.db.exists("Item", item_code):
            frappe.throw("Item not found: " + item_code)
        item_row = frappe.db.get_value(
            "Item",
            item_code,
            ["item_name", "stock_uom", "standard_rate", "disabled"],
            as_dict=True,
        )
        if item_row and item_row.get("disabled"):
            frappe.throw("Item is disabled: " + item_code)
        qty = frappe.utils.flt(line.get("qty"))
        if qty <= 0:
            qty = 1
        rate_raw = line.get("rate")
        if rate_raw in (None, ""):
            rate = standard_rate_for(item_code, price_list, item_row.get("stock_uom") if item_row else None)
        else:
            rate = frappe.utils.flt(rate_raw)
        if rate < 0:
            frappe.throw("Rates cannot be negative.")
        if len(description) > 500:
            description = description[:500]
        uom = str(line.get("uom") or (item_row.get("stock_uom") if item_row else None) or "Nos")
        invoice_items.append(
            {
                "item_code": item_code,
                "item_name": item_row.get("item_name") if item_row else item_code,
                "description": description or (item_row.get("item_name") if item_row else item_code),
                "qty": qty,
                "rate": rate,
                "uom": uom,
                "stock_uom": item_row.get("stock_uom") if item_row else uom,
                "conversion_factor": 1,
            }
        )
    if not invoice_items:
        frappe.throw("Add at least one item to the invoice.")

if not customer:
    frappe.throw("Choose the customer.")
if not frappe.db.exists("Customer", customer):
    frappe.throw("Customer not found.")
customer_row = frappe.db.get_value(
    "Customer", customer, ["customer_name", "disabled"], as_dict=True
)
if customer_row and customer_row.get("disabled"):
    frappe.throw("That customer is disabled.")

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

company = company or (project.get("company") if project else None) or "Warefarer Company Limited"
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

posting_date = clean("posting_date", 20) or frappe.utils.today()
due_date = clean("due_date", 20) or posting_date
try:
    posting_date = str(frappe.utils.getdate(posting_date))
    due_date = str(frappe.utils.getdate(due_date))
except Exception:
    frappe.throw("Enter valid invoice and due dates.")
if due_date < posting_date:
    frappe.throw("The due date cannot be before the invoice date.")

price_list = "Standard Selling"
if not frappe.db.exists("Price List", price_list):
    price_list = None
cost_center = None
if project and project.get("cost_center"):
    if frappe.db.exists("Cost Center", project.get("cost_center")):
        cost_center = project.get("cost_center")

remarks = clean("remarks", 1000)
if not remarks and so_doc:
    remarks = "Invoice for " + (project.get("project_name") if project else so_doc.customer_name) + " (SO " + so_doc.name + ")"

doc = frappe.get_doc(
    {
        "doctype": "Sales Invoice",
        "naming_series": "ACC-SINV-.YYYY.-",
        "customer": customer,
        "company": company,
        "posting_date": posting_date,
        "due_date": due_date,
        "debit_to": receivable,
        "currency": currency,
        "conversion_rate": 1,
        "selling_price_list": price_list,
        "price_list_currency": currency,
        "plc_conversion_rate": 1,
        "ignore_pricing_rule": 1,
        "update_stock": 0,
        "project": project_id or None,
        "cost_center": cost_center,
        "remarks": remarks or None,
        "items": invoice_items,
    }
)
doc.flags.ignore_permissions = True
doc.insert()
doc.submit()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "customer": doc.customer,
        "customerName": customer_row.get("customer_name") if customer_row else doc.customer,
        "date": str(doc.posting_date) if doc.posting_date else posting_date,
        "dueDate": str(doc.due_date) if doc.due_date else due_date,
        "grandTotal": frappe.utils.flt(doc.grand_total),
        "outstandingAmount": frappe.utils.flt(doc.outstanding_amount),
        "currency": doc.currency,
        "status": doc.status,
        "docstatus": doc.docstatus,
        "project": doc.get("project"),
        "costCenter": doc.get("cost_center"),
        "salesOrder": sales_order_id or None,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
