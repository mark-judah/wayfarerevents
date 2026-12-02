#!/usr/bin/env python3
"""Create the Security role and the Gate Log doctype on the Wayfarer site.

Server Scripts cannot create doctypes safely, so this one-off deploy uses the
Administrator API key (deploy-only, never used by the app). The repo files are
the source of truth.

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_gate_log.py

Existing documents are left unchanged; re-running is safe.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
DOCTYPE_FILE = ROOT / "doctypes" / "gateLog.json"
BASE = os.environ["WAYFARER_API_URL"].rstrip("/")
AUTH = "token %s:%s" % (
    os.environ["WAYFARER_API_KEY"],
    os.environ["WAYFARER_API_SECRET"],
)


def request(method, path, payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        BASE + path,
        data=data,
        method=method,
        headers={
            "Authorization": AUTH,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as response:
            body = response.read().decode("utf-8")
            return response.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8")
        try:
            parsed = json.loads(body) if body else {}
        except ValueError:
            parsed = {"raw": body[:500]}
        return error.code, parsed


def ensure_role(role_name):
    path = "/api/resource/Role/" + urllib.parse.quote(role_name)
    status, body = request("GET", path)
    if status == 200:
        print("role exists", role_name)
        return True
    if status != 404:
        print("! could not read role", role_name, status, str(body)[:300])
        return False
    status, body = request(
        "POST",
        "/api/resource/Role",
        {"role_name": role_name, "desk_access": 1},
    )
    if status >= 400:
        print("! failed to create role", role_name, status, str(body)[:300])
        return False
    print("created role", role_name)
    return True


def ensure_doctype(name, payload):
    path = "/api/resource/DocType/" + urllib.parse.quote(name)
    status, body = request("GET", path)
    if status == 200:
        print("doctype exists", name)
        return True
    if status != 404:
        print("! could not read doctype", name, status, str(body)[:300])
        return False
    status, body = request("POST", "/api/resource/DocType", payload)
    if status >= 400:
        print("! failed to create doctype", name, status, str(body)[:600])
        return False
    print("created doctype", name)
    return True


def ensure_director_profile_has_security():
    """The app's Director profile already reaches the gate; this also adds the
    Security role to the Frappe Role Profile named Director, as requested."""
    path = "/api/resource/Role%20Profile/Director"
    status, body = request("GET", path)
    if status == 404:
        print("role profile Director not found; skipped")
        return True
    if status != 200:
        print("! could not read role profile Director", status, str(body)[:300])
        return False

    doc = body.get("data") or {}
    roles = []
    for row in doc.get("roles") or []:
        name = row.get("role")
        if name:
            roles.append(name)
    if "Security" in roles:
        print("role profile Director already has Security")
        return True

    roles.append("Security")
    payload = {"roles": [{"role": name} for name in roles]}
    status, result = request("PUT", path, payload)
    if status >= 400:
        print("! failed to add Security to role profile Director", status, str(result)[:300])
        return False
    print("added Security to role profile Director")
    return True


def main():
    if not DOCTYPE_FILE.is_file():
        sys.exit("Missing " + str(DOCTYPE_FILE))

    payload = json.loads(DOCTYPE_FILE.read_text(encoding="utf-8"))
    ok = ensure_role("Security")
    ok = ensure_doctype(payload["name"], payload) and ok
    ok = ensure_director_profile_has_security() and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
