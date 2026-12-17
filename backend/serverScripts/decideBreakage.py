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
    frappe.throw("Only the Project Manager can approve or reject breakages.")

breakage_id = (frappe.form_dict.get("id") or "").strip()
if not breakage_id:
    frappe.throw("Choose a breakage.")
if not frappe.db.exists("Breakage", breakage_id):
    frappe.throw("Breakage not found.")

action = (frappe.form_dict.get("action") or "approve").strip().lower()
if action not in ("approve", "reject"):
    frappe.throw("Choose approve or reject.")

doc = frappe.get_doc("Breakage", breakage_id)
if doc.status != "Pending":
    frappe.throw("This breakage has already been decided.")

if action == "approve":
    doc.status = "Approved"
else:
    doc.status = "Rejected"
doc.approved_by = user
note = (frappe.form_dict.get("note") or "").strip()
if len(note) > 500:
    note = note[:500]
if note:
    doc.decision_note = note
doc.flags.ignore_permissions = True
doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "status": doc.status,
        "approvedBy": doc.approved_by,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
