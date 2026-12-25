"""Compare the routes declared in the code with front/public/docs/openapi.yaml.

Fails when a route is missing from the document, when the document describes a
route that no longer exists, or when a $ref is broken.
Run from the repository root:  python scripts/check_openapi.py   (needs PyYAML)
"""
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "front/public/docs/openapi.yaml"
CORE = ROOT / "core-service/src"
METHODS = ("get", "post", "put", "patch", "delete")


def normalize(path):
    path = re.sub(r":(\w+)", r"{\1}", path)
    return path.rstrip("/") or "/"


def express_routes(source, prefix, receiver):
    pattern = rf"\b{receiver}\.({'|'.join(METHODS)})\(\s*['\"]([^'\"]+)['\"]"
    return {(verb, normalize(prefix + path)) for verb, path in re.findall(pattern, source)}


def core_routes():
    server = (CORE / "server.js").read_text(encoding="utf-8")
    files = dict(re.findall(r"const (\w+) = require\('\./(modules/[^']+)'\)", server))
    mounts = [(p, files[name]) for p, name in re.findall(r"app\.use\('(/api/[^']+)', (\w+)\)", server) if name in files]
    mounts += re.findall(r"app\.use\('([^']+)', require\('\./(modules/[^']+)'\)\)", server)
    routes = express_routes(server, "", "app")
    for prefix, file in mounts:
        routes |= express_routes((CORE / f"{file}.js").read_text(encoding="utf-8"), prefix, "router")
    return routes


def auth_routes():
    routes = express_routes((ROOT / "back/server.js").read_text(encoding="utf-8"), "", "app")
    return routes | express_routes((ROOT / "back/routes/user.js").read_text(encoding="utf-8"), "/api/users", "router")


def ai_routes():
    routes = set()
    for file in (ROOT / "ai-agent-service/app/routers").glob("*.py"):
        found = re.findall(r"@router\.(get|post|put|patch|delete|websocket)\(\s*\"([^\"]+)\"", file.read_text(encoding="utf-8"))
        routes |= {("get" if verb == "websocket" else verb, "/ai" + path) for verb, path in found}
    return routes


def main():
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    documented = set()
    operation_ids = []
    for path, operations in spec["paths"].items():
        for verb, operation in operations.items():
            documented.add((verb, path))
            operation_ids.append(operation["operationId"])
            if "x-alias" in operation:
                documented.add((verb, operation["x-alias"]))

    code = core_routes() | auth_routes() | ai_routes()
    errors = [f"missing from the document: {v.upper()} {p}" for v, p in sorted(code - documented)]
    errors += [f"documented but not in the code: {v.upper()} {p}" for v, p in sorted(documented - code)]
    errors += [f"duplicate operationId: {i}" for i in sorted({i for i in operation_ids if operation_ids.count(i) > 1})]

    for ref in set(re.findall(r"#/components/(\w+/\w+)", SPEC.read_text(encoding="utf-8"))):
        kind, name = ref.split("/")
        if name not in spec["components"].get(kind, {}):
            errors.append(f"broken reference: {ref}")

    if errors:
        print("\n".join(errors))
        sys.exit(1)
    print(f"OpenAPI document up to date: {len(code)} routes, {len(operation_ids)} operations")


if __name__ == "__main__":
    main()
