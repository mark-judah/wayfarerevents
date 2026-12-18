# OTA manifest body for Wayfarer Field.
# The expo-updates client requests
# /api/method/upande_mobile.api.ota.manifest?app=Wayfarer%20Field
# with the expo-runtime-version header. Server Scripts cannot read request
# headers or set HTTP response headers, so this script serves the manifest for
# the current runtime (1.5) and Nginx must add `expo-protocol-version: 1`.
runtime = "1.5"
url = (
    "https://mark-judah.github.io/wayfarerevents/ota/android/"
    + runtime
    + "/manifest.json"
)
manifest = None
try:
    manifest = frappe.make_get_request(url)
except Exception:
    manifest = None
frappe.response["type"] = "binary"
frappe.response["filename"] = "manifest.json"
if manifest:
    frappe.response["filecontent"] = json.dumps(manifest)
else:
    frappe.response["filecontent"] = ""
