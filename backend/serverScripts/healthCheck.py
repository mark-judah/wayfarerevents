frappe.flags.result = {
    "ok": True,
    "data": {
        "user": frappe.session.user,
        "fullName": frappe.get_fullname(frappe.session.user),
        "serverTime": frappe.utils.now_datetime().isoformat(),
        "currency": "KES",
    },
    "meta": {"apiVersion": 1},
}
