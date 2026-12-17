#!/usr/bin/env python3
"""Bulk-provision app logins for existing Casual employees using their phone.

Each casual gets:
  * a User whose username is the 12 digit phone (2547XXXXXXXX) and email
    2547XXXXXXXX@wayfarer.co.ke
  * initial password = the 12 digit phone (the app canonicalises the password
    the same way, so 0712... / +254712... both work)
  * custom_must_change_password = 1 (the app prompts them to change it)
  * roles Casual + Employee, role profile Casual
  * Employee.user_id linked back to the User

Idempotent: employees with an existing user_id or an existing User are skipped;
nothing is deleted. Employees with missing or malformed phone numbers are
skipped and listed so they can be fixed in the app profile.

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/provision_casual_accounts.py [--dry-run]
"""
import concurrent.futures
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ["WAYFARER_API_URL"].rstrip("/")
AUTH = "token %s:%s" % (
    os.environ["WAYFARER_API_KEY"],
    os.environ["WAYFARER_API_SECRET"],
)
EMAIL_DOMAIN = os.environ.get("WAYFARER_CREW_EMAIL_DOMAIN", "wayfarer.co.ke")
DRY_RUN = "--dry-run" in sys.argv
LIMIT = None
for index, arg in enumerate(sys.argv):
    if arg == "--limit" and index + 1 < len(sys.argv):
        LIMIT = int(sys.argv[index + 1])
WORKERS = 3
for index, arg in enumerate(sys.argv):
    if arg == "--workers" and index + 1 < len(sys.argv):
        WORKERS = max(1, int(sys.argv[index + 1]))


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
        with urllib.request.urlopen(req, timeout=90) as response:
            body = response.read().decode("utf-8")
            return response.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8")
        try:
            parsed = json.loads(body) if body else {}
        except ValueError:
            parsed = {"raw": body[:500]}
        return error.code, parsed


def normalize_phone(raw):
    digits = "".join(ch for ch in str(raw or "") if ch.isdigit())
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("2540"):
        digits = "254" + digits[4:]
    if digits.startswith("254"):
        local = digits[3:]
    elif digits.startswith("0"):
        local = digits[1:]
    else:
        local = digits
    if len(local) != 9 or local[0] not in ("7", "1"):
        return None
    return "+254" + local


def fetch_employees():
    rows = []
    offset = 0
    while True:
        path = (
            "/api/resource/Employee?fields="
            + urllib.parse.quote(
                json.dumps(
                    [
                        "name",
                        "employee_name",
                        "employment_type",
                        "status",
                        "cell_number",
                        "user_id",
                    ]
                )
            )
            + "&filters="
            + urllib.parse.quote(json.dumps([["employment_type", "=", "Casual"]]))
            + "&limit_start=%d&limit_page_length=200" % offset
        )
        status, body = request("GET", path)
        if status != 200:
            raise RuntimeError("could not list employees: %s %s" % (status, str(body)[:300]))
        page = body.get("data") or []
        rows.extend(page)
        if len(page) < 200:
            break
        offset += 200
    return rows


def split_name(full_name):
    words = (full_name or "").strip().split()
    if not words:
        return "Crew", ""
    if len(words) == 1:
        return words[0], ""
    return words[0], " ".join(words[1:])


def user_payload(emp, digits, mobile):
    first_name, last_name = split_name(emp.get("employee_name"))
    email = digits + "@" + EMAIL_DOMAIN
    return {
        "email": email,
        "username": digits,
        "mobile_no": mobile,
        "first_name": first_name,
        "last_name": last_name,
        "enabled": 1,
        "user_type": "System User",
        "send_welcome_email": 0,
        "role_profile_name": "Casual",
        "roles": [{"role": "Casual"}, {"role": "Employee"}],
        "custom_must_change_password": 1,
        "new_password": digits,
    }


def main():
    employees = fetch_employees()
    print("casual employees:", len(employees))

    plan = []
    skipped_no_phone = []
    skipped_existing = []
    for emp in employees:
        if emp.get("user_id"):
            skipped_existing.append(emp["name"])
            continue
        mobile = normalize_phone(emp.get("cell_number"))
        if not mobile:
            skipped_no_phone.append(emp["name"])
            continue
        digits = mobile[1:]
        plan.append((emp, digits, mobile))

    if LIMIT is not None:
        plan = plan[:LIMIT]
    print("to create:", len(plan))
    print("already have an account:", len(skipped_existing))
    print("missing/malformed phone (skipped):", len(skipped_no_phone), skipped_no_phone[:20])
    if DRY_RUN:
        print("dry run: no changes made")
        return

    def link_one(item):
        emp, digits, mobile = item
        status = 0
        body = {}
        for attempt in range(4):
            status, body = request(
                "POST",
                "/api/method/provisionCrewAccount",
                {"employee": emp["name"]},
            )
            if status < 500 and status != 429:
                break
            time.sleep(3)
        if status >= 400:
            text = str(body)
            if "Throttled" in text:
                return (False, False, (emp["name"], status, "Throttled: Frappe allows 60 new users per rolling hour"))
            return (False, False, (emp["name"], status, text[:200]))
        message = body.get("message") or body
        result = message.get("result") if isinstance(message, dict) and "result" in message else message
        data = result.get("data") if isinstance(result, dict) else None
        if not isinstance(data, dict) or not data.get("linked"):
            return (False, False, (emp["name"], status, str(body)[:200]))
        return (bool(data.get("created")), True, None)

    created = 0
    linked = 0
    failed = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = {pool.submit(link_one, item): item[0]["name"] for item in plan}
        done = 0
        for future in concurrent.futures.as_completed(futures):
            done += 1
            try:
                was_created, was_linked, failure = future.result()
            except Exception as exc:
                failed.append((futures[future], 0, str(exc)[:200]))
                continue
            if was_created:
                created += 1
            if was_linked:
                linked += 1
            if failure:
                failed.append(failure)
            if done % 25 == 0:
                print("progress:", done, "/", len(plan), flush=True)

    print("created users:", created)
    print("linked employees:", linked)
    print("failed:", len(failed), failed[:20])
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
