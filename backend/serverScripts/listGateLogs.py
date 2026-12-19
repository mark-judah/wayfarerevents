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

if not frappe.db.exists("DocType", "Gate Log"):
    frappe.throw("The gate log is not available on this site.")

direction = (frappe.form_dict.get("direction") or "All").strip()
if direction not in ("All", "In", "Out"):
    frappe.throw("Unknown direction.")

search = (frappe.form_dict.get("q") or "").strip()
if len(search) > 80:
    search = search[:80]

try:
    limit = int(frappe.form_dict.get("limit") or 50)
except Exception:
    limit = 50
if limit < 1:
    limit = 1
if limit > 200:
    limit = 200

try:
    offset = int(frappe.form_dict.get("offset") or 0)
except Exception:
    offset = 0
if offset < 0:
    offset = 0
if offset > 5000:
    offset = 5000

filters = {}
if direction in ("In", "Out"):
    filters["direction"] = direction

fields = [
    "name",
    "gate_time",
    "direction",
    "person_type",
    "person_name",
    "company",
    "phone",
    "id_number",
    "id_type",
    "visitor",
    "duplicate_flag",
    "employee",
    "employee_name",
    "visit_purpose",
    "supplier",
    "supplier_name",
    "contractor_service",
    "supplier_activity",
    "payment_mode",
    "purchase_order",
    "delivery_note",
    "delivery_note_name",
    "delivery_goods_confirmed",
    "project",
    "project_name",
    "vehicle",
    "vehicle_type",
    "vehicle_no",
    "vehicle_registration",
    "driver_name",
    "destination",
    "mileage",
    "purpose",
    "items",
    "notes",
    "security_officer",
    "creation",
]

or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [
        ["person_name", "like", pattern],
        ["company", "like", pattern],
        ["employee_name", "like", pattern],
        ["supplier_name", "like", pattern],
        ["project_name", "like", pattern],
        ["vehicle_no", "like", pattern],
        ["vehicle_registration", "like", pattern],
        ["driver_name", "like", pattern],
        ["id_number", "like", pattern],
    ]

if filters and or_filters:
    rows = frappe.get_all(
        "Gate Log",
        filters=filters,
        or_filters=or_filters,
        fields=fields,
        order_by="gate_time desc, creation desc",
        limit_page_length=limit + 1,
        start=offset,
    )
elif filters:
    rows = frappe.get_all(
        "Gate Log",
        filters=filters,
        fields=fields,
        order_by="gate_time desc, creation desc",
        limit_page_length=limit + 1,
        start=offset,
    )
elif or_filters:
    rows = frappe.get_all(
        "Gate Log",
        or_filters=or_filters,
        fields=fields,
        order_by="gate_time desc, creation desc",
        limit_page_length=limit + 1,
        start=offset,
    )
else:
    rows = frappe.get_all(
        "Gate Log",
        fields=fields,
        order_by="gate_time desc, creation desc",
        limit_page_length=limit + 1,
        start=offset,
    )
has_more = len(rows) > limit
if has_more:
    rows = rows[:limit]

tools_by_parent = {}
if rows and frappe.db.exists("DocType", "Gate Log Item"):
    parent_ids = [row.get("name") for row in rows]
    tool_rows = frappe.get_all(
        "Gate Log Item",
        filters={"parent": ["in", parent_ids]},
        fields=["parent", "item_name", "quantity", "returned"],
        order_by="idx asc",
        limit_page_length=1000,
    )
    for tool in tool_rows:
        parent = tool.get("parent")
        if parent not in tools_by_parent:
            tools_by_parent[parent] = []
        tools_by_parent[parent].append(
            {
                "name": tool.get("item_name"),
                "quantity": frappe.utils.flt(tool.get("quantity")),
                "returned": bool(tool.get("returned")),
            }
        )

# A visit is closed when a checkout Out record carries the deterministic
# checkout-<in name> client id created by the app.
checkout_ids = []
for row in rows:
    if row.get("direction") == "In":
        checkout_ids.append("checkout-" + row.get("name"))

checked_out = set()
if checkout_ids:
    for checkout_row in frappe.get_all(
        "Gate Log",
        filters={"client_id": ["in", checkout_ids]},
        fields=["client_id"],
        limit_page_length=len(checkout_ids),
    ):
        checked_out.add(checkout_row.get("client_id"))

data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "gateTime": str(row.get("gate_time")) if row.get("gate_time") else None,
            "direction": row.get("direction"),
            "personType": row.get("person_type"),
            "personName": row.get("person_name"),
            "company": row.get("company"),
            "phone": row.get("phone"),
            "idNumber": row.get("id_number"),
            "idType": row.get("id_type"),
            "visitor": row.get("visitor"),
            "duplicateFlag": row.get("duplicate_flag"),
            "employee": row.get("employee"),
            "employeeName": row.get("employee_name"),
            "visitPurpose": row.get("visit_purpose"),
            "supplier": row.get("supplier"),
            "supplierName": row.get("supplier_name"),
            "contractorService": row.get("contractor_service"),
            "supplierActivity": row.get("supplier_activity"),
            "paymentMode": row.get("payment_mode"),
            "purchaseOrder": row.get("purchase_order"),
            "deliveryNote": row.get("delivery_note"),
            "deliveryNoteName": row.get("delivery_note_name"),
            "deliveryGoodsConfirmed": bool(row.get("delivery_goods_confirmed")),
            "project": row.get("project"),
            "projectName": row.get("project_name"),
            "vehicle": row.get("vehicle"),
            "vehicleType": row.get("vehicle_type"),
            "vehicleNo": row.get("vehicle_no"),
            "vehicleRegistration": row.get("vehicle_registration"),
            "driverName": row.get("driver_name"),
            "destination": row.get("destination"),
            "mileage": frappe.utils.flt(row.get("mileage")),
            "purpose": row.get("purpose"),
            "items": row.get("items"),
            "tools": tools_by_parent.get(row.get("name")) or [],
            "notes": row.get("notes"),
            "securityOfficer": row.get("security_officer"),
            "createdAt": str(row.get("creation")) if row.get("creation") else None,
            "checkedOut": (
                row.get("direction") == "In"
                and ("checkout-" + row.get("name")) in checked_out
            ),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {
        "direction": direction,
        "limit": limit,
        "offset": offset,
        "hasMore": has_more,
        "nextOffset": offset + len(data) if has_more else None,
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
