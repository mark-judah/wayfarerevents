user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

allowed = user == "Administrator"
if not allowed:
    for role_row in frappe.get_all(
        "Has Role",
        filters={
            "parent": user,
            "parenttype": "User",
            "role": "System Manager",
        },
        fields=["role"],
        limit_page_length=1,
    ):
        allowed = True
if not allowed:
    frappe.throw("Only a System Manager can impersonate users.")

q = (frappe.form_dict.get("q") or "").strip().lower()

rows = frappe.get_all(
    "User",
    filters={"enabled": 1, "user_type": "System User"},
    fields=["name", "full_name", "email"],
    order_by="full_name asc",
    limit_page_length=0,
)

data = []
for row in rows:
    uid = str(row.get("name") or "")
    full_name = str(row.get("full_name") or uid)
    email = str(row.get("email") or "")
    if q and q not in full_name.lower() and q not in uid.lower() and q not in email.lower():
        continue
    data.append(
        {
            "id": uid,
            "fullName": full_name,
            "email": email,
            "isCurrent": uid == user,
        }
    )
    if len(data) >= 100:
        break

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
