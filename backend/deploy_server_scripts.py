#!/usr/bin/env python3
"""Upsert the repo's Server Scripts of type API to the Wayfarer site.

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_server_scripts.py [method ...]

With method names, only those scripts are deployed; without them every script
in backend/serverScripts is upserted.

The repo is the source of truth; this only copies the files to the site.
No secrets are printed.
"""
import argparse
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
SCRIPTS = ROOT / "serverScripts"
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


def main():
    if not SCRIPTS.is_dir():
        sys.exit("No serverScripts directory next to this file.")

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "names",
        nargs="*",
        help="script names to deploy (without .py); all when omitted",
    )
    args = parser.parse_args()

    if args.names:
        paths = []
        for name in args.names:
            path = SCRIPTS / (name + ".py")
            if not path.is_file():
                sys.exit("No such script: " + name)
            paths.append(path)
    else:
        paths = sorted(SCRIPTS.glob("*.py"))

    # The OTA manifest endpoint must stay behind the old mobile-kit path and
    # answer phones before sign-in.
    GUEST_SCRIPTS = {"otaManifest"}
    API_METHODS = {"otaManifest": "upande_mobile.api.ota.manifest"}

    failed = 0
    for path in paths:
        name = path.stem
        payload = {
            "script_type": "API",
            "api_method": API_METHODS.get(name, name),
            "script": path.read_text(encoding="utf-8"),
            "disabled": 0,
            "allow_guest": 1 if name in GUEST_SCRIPTS else 0,
        }
        doc_path = "/api/resource/Server%20Script/" + urllib.parse.quote(name)
        status, existing = request("GET", doc_path)
        if status == 200:
            status, result = request("PUT", doc_path, payload)
            action = "updated"
        elif status == 404:
            payload["name"] = name
            status, result = request("POST", "/api/resource/Server%20Script", payload)
            action = "created"
        else:
            print("! could not read", name, status, str(existing)[:300])
            failed += 1
            continue

        if status >= 400:
            print("! failed", name, status, str(result)[:300])
            failed += 1
        else:
            print(action, name)

    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
