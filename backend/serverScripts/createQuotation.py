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


customer = clean("customer", 140)
if not customer:
    frappe.throw("Choose the customer.")
if not frappe.db.exists("Customer", customer):
    frappe.throw("Customer not found.")
customer_row = frappe.db.get_value(
    "Customer", customer, ["customer_name", "disabled"], as_dict=True
)
if customer_row and customer_row.get("disabled"):
    frappe.throw("That customer is disabled.")

companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
if not companies:
    frappe.throw("No company is configured on this site.")
company = companies[0].get("name")
currency = frappe.db.get_value("Company", company, "default_currency") or "KES"
price_list = "Standard Selling"
if not frappe.db.exists("Price List", price_list):
    price_list = None

txn_date = clean("transaction_date", 20) or frappe.utils.today()
valid_till = clean("valid_till", 20)
try:
    txn_date = str(frappe.utils.getdate(txn_date))
    if valid_till:
        valid_till = str(frappe.utils.getdate(valid_till))
except Exception:
    frappe.throw("Enter valid quotation dates.")
if valid_till and valid_till < txn_date:
    frappe.throw("The valid until date cannot be before the quotation date.")

raw_items = frappe.form_dict.get("items")
if isinstance(raw_items, str):
    try:
        items = json.loads(raw_items)
    except Exception:
        frappe.throw("The quotation items are not valid.")
elif isinstance(raw_items, list):
    items = raw_items
else:
    items = []
if not items:
    frappe.throw("Add at least one item to the quotation.")
if len(items) > 50:
    frappe.throw("Too many lines on one quotation.")

quote_items = []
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
    quote_items.append(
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
if not quote_items:
    frappe.throw("Add at least one item to the quotation.")

doc = frappe.get_doc(
    {
        "doctype": "Quotation",
        "naming_series": "SAL-QTN-.YYYY.-",
        "quotation_to": "Customer",
        "party_name": customer,
        "customer_name": customer_row.get("customer_name") if customer_row else customer,
        "company": company,
        "transaction_date": txn_date,
        "valid_till": valid_till or None,
        "order_type": "Sales",
        "currency": currency,
        "conversion_rate": 1,
        "selling_price_list": price_list,
        "price_list_currency": currency,
        "plc_conversion_rate": 1,
        "ignore_pricing_rule": 1,
        "remarks": clean("remarks", 1000) or None,
        "items": quote_items,
    }
)
doc.flags.ignore_permissions = True
doc.insert()
doc.submit()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "customer": customer,
        "customerName": customer_row.get("customer_name") if customer_row else customer,
        "date": str(doc.transaction_date) if doc.transaction_date else txn_date,
        "validTill": str(doc.valid_till) if doc.get("valid_till") else None,
        "grandTotal": frappe.utils.flt(doc.grand_total),
        "currency": doc.currency,
        "status": doc.status,
        "docstatus": doc.docstatus,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
