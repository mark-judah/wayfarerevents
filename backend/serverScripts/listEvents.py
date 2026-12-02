ALLOWED_STATUS = ("All", "Open", "Completed", "Cancelled")

status = frappe.form_dict.get("status") or "All"
if status not in ALLOWED_STATUS:
    frappe.throw("Unknown event status filter.")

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

where = []
params = {"limit_plus": limit + 1, "offset": offset}
if status == "All":
    where.append("p.status != 'Cancelled'")
else:
    where.append("p.status = %(status)s")
    params["status"] = status

project_sql = """
SELECT
  p.name, p.project_name, p.customer, p.status, p.custom_venue,
  p.expected_start_date, p.expected_end_date,
  p.custom_crew_total, p.total_expense_claim,
  p.event_enquiry, p.sales_order,
  ee.guests, ee.event_type
FROM `tabProject` p
LEFT JOIN `tabEvent Enquiry` ee ON ee.name = p.event_enquiry
WHERE """ + " AND ".join(where) + """
ORDER BY p.expected_start_date DESC, p.name DESC
LIMIT %(limit_plus)s OFFSET %(offset)s
"""

rows = frappe.db.sql(project_sql, params, as_dict=True)
has_more = len(rows) > limit
if has_more:
    rows = rows[:limit]

projects = []
for row in rows:
    projects.append(row.get("name"))

sales_by_project = {}
profit_by_project = {}
crew_by_project = {}

if projects:
    sales_rows = frappe.db.sql("""
SELECT project,
       COALESCE(SUM(order_value), 0) AS order_value,
       COALESCE(SUM(invoiced), 0) AS invoiced,
       COALESCE(SUM(received), 0) AS received
FROM (
  SELECT so.project AS project, SUM(so.base_grand_total) AS order_value,
         0 AS invoiced, 0 AS received
  FROM `tabSales Order` so
  WHERE so.docstatus = 1 AND so.project IN %(projects)s
  GROUP BY so.project
  UNION ALL
  SELECT si.project AS project, 0 AS order_value,
         SUM(si.base_grand_total) AS invoiced,
         SUM(si.base_grand_total - si.outstanding_amount) AS received
  FROM `tabSales Invoice` si
  WHERE si.docstatus = 1 AND si.project IN %(projects)s
  GROUP BY si.project
) x
GROUP BY project
""", {"projects": projects}, as_dict=True)
    for row in sales_rows:
        sales_by_project[row.get("project")] = row

    profit_rows = frappe.db.sql("""
SELECT g.project,
       COALESCE(SUM(CASE WHEN a.root_type = 'Income' THEN g.credit - g.debit ELSE 0 END), 0) AS revenue,
       COALESCE(SUM(CASE WHEN a.root_type = 'Expense' THEN g.debit - g.credit ELSE 0 END), 0) AS total_costs
FROM `tabGL Entry` g
JOIN `tabAccount` a ON a.name = g.account
WHERE g.is_cancelled = 0 AND g.project IN %(projects)s
GROUP BY g.project
""", {"projects": projects}, as_dict=True)
    for row in profit_rows:
        profit_by_project[row.get("project")] = row

    crew_rows = frappe.db.sql("""
SELECT parent, COUNT(*) AS crew_count, COALESCE(SUM(amount), 0) AS crew_pay
FROM `tabEvent Crew Member`
WHERE parenttype = 'Project' AND parent IN %(projects)s
GROUP BY parent
""", {"projects": projects}, as_dict=True)
    for row in crew_rows:
        crew_by_project[row.get("parent")] = row

today = frappe.utils.today()
data = []
for row in rows:
    name = row.get("name")
    start = row.get("expected_start_date")
    end = row.get("expected_end_date")
    start_text = str(start) if start else None
    end_text = str(end) if end else None
    live = bool(
        row.get("status") == "Open"
        and start_text
        and end_text
        and start_text <= today
        and end_text >= today
    )

    sales = sales_by_project.get(name) or {}
    profit = profit_by_project.get(name) or {}
    crew = crew_by_project.get(name) or {}
    revenue = frappe.utils.flt(profit.get("revenue"))
    total_costs = frappe.utils.flt(profit.get("total_costs"))
    event_profit = revenue - total_costs
    margin = round(event_profit * 100 / revenue, 1) if revenue else None

    guests = None
    if row.get("guests") is not None:
        guests = int(row.get("guests") or 0)

    data.append({
        "id": name,
        "name": row.get("project_name"),
        "customer": row.get("customer"),
        "venue": row.get("custom_venue"),
        "startDate": start_text,
        "endDate": end_text,
        "status": row.get("status"),
        "live": live,
        "guests": guests,
        "eventType": row.get("event_type"),
        "orderValue": frappe.utils.flt(sales.get("order_value")),
        "invoiced": frappe.utils.flt(sales.get("invoiced")),
        "received": frappe.utils.flt(sales.get("received")),
        "revenue": revenue,
        "costs": total_costs,
        "profit": event_profit,
        "margin": margin,
        "crewCount": int(crew.get("crew_count") or 0),
        "crewTotal": frappe.utils.flt(crew.get("crew_pay")),
        "claimTotal": frappe.utils.flt(row.get("total_expense_claim")),
        "enquiry": row.get("event_enquiry"),
        "salesOrder": row.get("sales_order"),
    })

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {
        "limit": limit,
        "offset": offset,
        "hasMore": has_more,
        "nextOffset": offset + len(data) if has_more else None,
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
