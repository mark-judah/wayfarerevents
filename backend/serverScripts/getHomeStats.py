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

today = frappe.utils.today()

# --- enquiries ---------------------------------------------------------------
enquiry_meta = frappe.get_meta("Event Enquiry")
enquiry_fields = {}
for field in enquiry_meta.fields:
    enquiry_fields[field.fieldname] = 1

with_project = "0"
if "project" in enquiry_fields:
    with_project = (
        "(SELECT COUNT(*) FROM `tabEvent Enquiry` WHERE project IS NOT NULL AND project != '')"
    )
with_order = "0"
if "sales_order" in enquiry_fields:
    with_order = (
        "(SELECT COUNT(*) FROM `tabEvent Enquiry` WHERE sales_order IS NOT NULL AND sales_order != '')"
    )
with_quotation = "0"
if "quotation" in enquiry_fields:
    with_quotation = (
        "(SELECT COUNT(*) FROM `tabEvent Enquiry` WHERE quotation IS NOT NULL AND quotation != '')"
    )

estimated_value = "0"
if frappe.db.exists("DocType", "Event Enquiry Cost"):
    cost_meta = frappe.get_meta("Event Enquiry Cost")
    has_amount = False
    for field in cost_meta.fields:
        if field.fieldname == "amount":
            has_amount = True
    if has_amount:
        estimated_value = "(SELECT COALESCE(SUM(amount), 0) FROM `tabEvent Enquiry Cost`)"

enquiry_sql = (
    "SELECT (SELECT COUNT(*) FROM `tabEvent Enquiry`) AS total, "
    + with_project
    + " AS with_project, "
    + with_order
    + " AS with_order, "
    + with_quotation
    + " AS with_quotation, "
    + estimated_value
    + " AS estimated_value"
)
enquiry_row = frappe.db.sql(enquiry_sql, as_dict=True)[0]
enquiry_total = frappe.utils.cint(enquiry_row.get("total"))
enquiry_with_project = frappe.utils.cint(enquiry_row.get("with_project"))

# --- casuals -----------------------------------------------------------------
casual_sql = """
SELECT COUNT(*) AS total,
       SUM(CASE WHEN EXISTS (
             SELECT 1 FROM `tabEvent Crew Member` c
             WHERE c.employee = e.name AND c.parenttype = 'Project'
       ) THEN 1 ELSE 0 END) AS with_event,
       SUM(CASE WHEN NOT EXISTS (
             SELECT 1 FROM `tabEvent Crew Member` c
             WHERE c.employee = e.name AND c.parenttype = 'Project'
       ) THEN 1 ELSE 0 END) AS without_event
FROM `tabEmployee` e
WHERE e.employment_type = 'Casual'
"""
casual_row = frappe.db.sql(casual_sql, as_dict=True)[0]

# --- attendance today --------------------------------------------------------
attendance_meta = frappe.get_meta("Attendance")
has_custom_project = False
for field in attendance_meta.fields:
    if field.fieldname == "custom_project":
        has_custom_project = True

if has_custom_project:
    attendance_sql = """
SELECT
  (SELECT COUNT(DISTINCT c.employee)
     FROM `tabEvent Crew Member` c
     JOIN `tabProject` p ON p.name = c.parent
    WHERE c.parenttype = 'Project'
      AND p.status = 'Open'
      AND p.expected_start_date <= %(today)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)) AS crew_today,
  (SELECT COUNT(DISTINCT a.employee)
     FROM `tabAttendance` a
     JOIN `tabProject` p ON p.name = a.custom_project
    WHERE a.attendance_date = %(today)s AND a.docstatus < 2
      AND p.status = 'Open'
      AND p.expected_start_date <= %(today)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)
      AND a.status = 'Present') AS present,
  (SELECT COUNT(DISTINCT a.employee)
     FROM `tabAttendance` a
     JOIN `tabProject` p ON p.name = a.custom_project
    WHERE a.attendance_date = %(today)s AND a.docstatus < 2
      AND p.status = 'Open'
      AND p.expected_start_date <= %(today)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)
      AND a.status = 'Half Day') AS half,
  (SELECT COUNT(DISTINCT a.employee)
     FROM `tabAttendance` a
     JOIN `tabProject` p ON p.name = a.custom_project
    WHERE a.attendance_date = %(today)s AND a.docstatus < 2
      AND p.status = 'Open'
      AND p.expected_start_date <= %(today)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)
      AND a.status = 'Absent') AS absent,
  (SELECT COUNT(DISTINCT a.employee)
     FROM `tabAttendance` a
     JOIN `tabProject` p ON p.name = a.custom_project
    WHERE a.attendance_date = %(today)s AND a.docstatus < 2
      AND p.status = 'Open'
      AND p.expected_start_date <= %(today)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)
      AND a.status IN ('Present', 'Half Day', 'Absent')) AS marked
"""
    attendance_row = frappe.db.sql(attendance_sql, {"today": today}, as_dict=True)[0]
    attendance_people_sql = """
SELECT a.employee AS employee,
       COALESCE(NULLIF(e.employee_name, ''), a.employee_name, a.employee) AS name,
       a.status AS status,
       COALESCE(NULLIF(a.shift, ''), 'Day') AS shift,
       a.custom_project AS project,
       p.project_name AS project_name
FROM `tabAttendance` a
JOIN `tabProject` p ON p.name = a.custom_project
LEFT JOIN `tabEmployee` e ON e.name = a.employee
WHERE a.attendance_date = %(today)s AND a.docstatus < 2
  AND p.status = 'Open'
  AND p.expected_start_date <= %(today)s
  AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(today)s)
  AND a.status IN ('Present', 'Half Day', 'Absent')
ORDER BY a.status ASC, name ASC
LIMIT 200
"""
    attendance_people = frappe.db.sql(attendance_people_sql, {"today": today}, as_dict=True)
else:
    attendance_row = {}
    attendance_people = []


# --- gate today --------------------------------------------------------------
if frappe.db.exists("DocType", "Gate Log"):
    gate_sql = """
SELECT
  COALESCE(SUM(CASE WHEN direction = 'In' THEN 1 ELSE 0 END), 0) AS in_count,
  COALESCE(SUM(CASE WHEN direction = 'Out' THEN 1 ELSE 0 END), 0) AS out_count,
  COUNT(*) AS total
FROM `tabGate Log`
WHERE DATE(gate_time) = %(today)s
"""
    gate_row = frappe.db.sql(gate_sql, {"today": today}, as_dict=True)[0]
else:
    gate_row = {}

present = frappe.utils.cint(attendance_row.get("present"))
half = frappe.utils.cint(attendance_row.get("half"))
absent = frappe.utils.cint(attendance_row.get("absent"))
marked = frappe.utils.cint(attendance_row.get("marked"))
crew_today = frappe.utils.cint(attendance_row.get("crew_today"))
unmarked = crew_today - marked
if unmarked < 0:
    unmarked = 0

gate_in = frappe.utils.cint(gate_row.get("in_count"))
gate_out = frappe.utils.cint(gate_row.get("out_count"))
on_site = gate_in - gate_out
if on_site < 0:
    on_site = 0

frappe.flags.result = {
    "ok": True,
    "data": {
        "date": today,
        "enquiries": {
            "total": enquiry_total,
            "open": max(0, enquiry_total - enquiry_with_project),
            "withProject": enquiry_with_project,
            "withOrder": frappe.utils.cint(enquiry_row.get("with_order")),
            "withQuotation": frappe.utils.cint(enquiry_row.get("with_quotation")),
            "estimatedValue": frappe.utils.flt(enquiry_row.get("estimated_value")),
        },
        "casuals": {
            "total": frappe.utils.cint(casual_row.get("total")),
            "withEvent": frappe.utils.cint(casual_row.get("with_event")),
            "withoutEvent": frappe.utils.cint(casual_row.get("without_event")),
        },
        "attendance": {
            "present": present,
            "half": half,
            "absent": absent,
            "marked": marked,
            "unmarked": unmarked,
            "crewToday": crew_today,
            "people": [
                {
                    "employee": person.get("employee"),
                    "name": person.get("name") or person.get("employee"),
                    "status": person.get("status"),
                    "shift": person.get("shift") or "Day",
                    "eventId": person.get("project"),
                    "eventName": person.get("project_name") or person.get("project"),
                }
                for person in attendance_people
            ],
        },
        "gate": {
            "in": gate_in,
            "out": gate_out,
            "total": frappe.utils.cint(gate_row.get("total")),
            "onSite": on_site,
        },
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
