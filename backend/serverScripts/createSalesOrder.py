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


quotation_id = clean("quotation", 140)
quotation_doc = None
if quotation_id:
    if not frappe.db.exists("Quotation", quotation_id):
        frappe.throw("Quotation not found.")
    quotation_doc = frappe.get_doc("Quotation", quotation_id)
    if quotation_doc.docstatus != 1:
        frappe.throw("Submit the quotation before ordering from it.")
    q_status = quotation_doc.get("status")
    if q_status in ("Ordered", "Lost", "Cancelled"):
        frappe.throw("This quotation is already " + str(q_status).lower() + ".")

customer = clean("customer", 140)
if quotation_doc:
    if customer and customer != quotation_doc.get("party_name"):
        frappe.throw("The customer does not match the quotation.")
    customer = quotation_doc.get("party_name")
if not customer:
    frappe.throw("Choose the customer.")
if not frappe.db.exists("Customer", customer):
    frappe.throw("Customer not found.")
customer_row = frappe.db.get_value(
    "Customer", customer, ["customer_name", "disabled"], as_dict=True
)
if customer_row and customer_row.get("disabled"):
    frappe.throw("That customer is disabled.")

project_id = clean("project", 140)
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
currency = frappe.db.get_value("Company", company, "default_currency") or "KES"

txn_date = clean("transaction_date", 20) or frappe.utils.today()
delivery_date = clean("delivery_date", 20) or txn_date
try:
    txn_date = str(frappe.utils.getdate(txn_date))
    delivery_date = str(frappe.utils.getdate(delivery_date))
except Exception:
    frappe.throw("Enter valid order and delivery dates.")
if delivery_date < txn_date:
    frappe.throw("The delivery date cannot be before the order date.")

price_list = "Standard Selling"
if not frappe.db.exists("Price List", price_list):
    price_list = None

cost_center = None
if project and project.get("cost_center"):
    if frappe.db.exists("Cost Center", project.get("cost_center")):
        cost_center = project.get("cost_center")

if quotation_doc:
    items = []
    for qrow in (quotation_doc.get("items") or []):
        items.append(
            {
                "item_code": qrow.get("item_code"),
                "description": qrow.get("description"),
                "qty": qrow.get("qty"),
                "rate": qrow.get("rate"),
                "uom": qrow.get("uom"),
                "quotation_item": qrow.get("name"),
                "prevdoc_docname": quotation_doc.name,
            }
        )
else:
    raw_items = frappe.form_dict.get("items")
    if isinstance(raw_items, str):
        try:
            items = json.loads(raw_items)
        except Exception:
            frappe.throw("The order items are not valid.")
    elif isinstance(raw_items, list):
        items = raw_items
    else:
        items = []
if not items:
    frappe.throw("Add at least one item to the sales order.")
if len(items) > 50:
    frappe.throw("Too many lines on one order.")

order_items = []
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
    row = {
        "item_code": item_code,
        "item_name": item_row.get("item_name") if item_row else item_code,
        "description": description or (item_row.get("item_name") if item_row else item_code),
        "qty": qty,
        "rate": rate,
        "uom": uom,
        "stock_uom": item_row.get("stock_uom") if item_row else uom,
        "conversion_factor": 1,
        "delivery_date": delivery_date,
    }
    if cost_center:
        row["cost_center"] = cost_center
    if line.get("quotation_item"):
        row["quotation_item"] = line.get("quotation_item")
        row["prevdoc_docname"] = line.get("prevdoc_docname") or quotation_id
    order_items.append(row)
if not order_items:
    frappe.throw("Add at least one item to the sales order.")

doc = frappe.get_doc(
    {
        "doctype": "Sales Order",
        "naming_series": "SAL-ORD-.YYYY.-",
        "customer": customer,
        "company": company,
        "transaction_date": txn_date,
        "delivery_date": delivery_date,
        "order_type": "Sales",
        "currency": currency,
        "conversion_rate": 1,
        "selling_price_list": price_list,
        "price_list_currency": currency,
        "plc_conversion_rate": 1,
        "ignore_pricing_rule": 1,
        "project": project_id or None,
        "cost_center": cost_center,
        "remarks": clean("remarks", 1000) or ("Order from quotation " + quotation_doc.name if quotation_doc else None),
        "items": order_items,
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
        "date": str(doc.transaction_date) if doc.transaction_date else txn_date,
        "deliveryDate": str(doc.delivery_date) if doc.delivery_date else delivery_date,
        "grandTotal": frappe.utils.flt(doc.grand_total),
        "currency": doc.currency,
        "status": doc.status,
        "docstatus": doc.docstatus,
        "project": doc.get("project"),
        "costCenter": doc.get("cost_center"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
