import http.client
import base64
import hashlib
import hmac
import http.server
import json
import os
import secrets
import threading
import time
import urllib.parse

PROJECTS = json.loads(os.environ.get("PROJECTS") or "{}")
LABEL = "docker-global.project"
ORIGINS = {o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://homepage.localhost").split(",") if o.strip()}
STOP_TIMEOUT = int(os.environ.get("STOP_TIMEOUT", "20"))
DOCKER_PROXY = os.environ.get("DOCKER_PROXY", "proxy-ctl:2375")
TOKEN_FILE = os.environ.get("TOKEN_FILE", "/data/token")
AUTH_FILE = os.environ.get("AUTH_FILE", "/auth/users")
START_GIVEUP = 180
DEPENDENCY_WAIT = 60

ops = {}
op_t0 = {}
lock = threading.Lock()


def docker(method, path):
    c = http.client.HTTPConnection(DOCKER_PROXY, timeout=120)
    try:
        c.request(method, path)
        r = c.getresponse()
        body = r.read()
        return r.status, (json.loads(body) if body and body[:1] in b"{[" else None)
    finally:
        c.close()


def find(label):
    f = urllib.parse.quote(json.dumps({"label": [label]}))
    code, data = docker("GET", f"/containers/json?all=1&filters={f}")
    return data if code == 200 and data else []


def containers(project):
    found = find(f"com.docker.compose.project={project}")
    return [c for c in found if c.get("Labels", {}).get("com.docker.compose.oneoff") != "True"]


def projects():
    found = {}
    for c in find(LABEL):
        labels = c.get("Labels", {})
        slug = labels.get("com.docker.compose.project")
        if slug and labels.get(LABEL):
            found[slug] = labels[LABEL]
    return {**found, **PROJECTS}


def service_of(c):
    return c.get("Labels", {}).get("com.docker.compose.service", "")


def dependencies(c):
    raw = c.get("Labels", {}).get("com.docker.compose.depends_on", "")
    out = {}
    for item in filter(None, raw.split(",")):
        parts = item.split(":")
        out[parts[0]] = parts[1] if len(parts) > 1 else "service_started"
    return out


def in_start_order(cs):
    pending = sorted(cs, key=service_of)
    ordered = []
    while pending:
        waiting = {service_of(c) for c in pending}
        ready = [c for c in pending if not (set(dependencies(c)) - {service_of(c)}) & waiting]
        ready = ready or pending
        ordered += ready
        pending = [c for c in pending if c not in ready]
    return ordered


def wait_for(slug, deps):
    limit = time.time() + DEPENDENCY_WAIT
    while time.time() < limit:
        blocked = False
        for c in containers(slug):
            condition = deps.get(service_of(c))
            if condition == "service_healthy":
                blocked |= "(healthy)" not in c.get("Status", "")
            elif condition == "service_completed_successfully":
                blocked |= not c.get("Status", "").startswith("Exited (0)")
        if not blocked:
            return
        time.sleep(1)


def without_finished_jobs(cs):
    jobs = {name for c in cs for name, condition in dependencies(c).items()
            if condition == "service_completed_successfully"}
    return [c for c in cs if not (service_of(c) in jobs and c.get("Status", "").startswith("Exited (0)"))]


def is_ready(c):
    st = c.get("Status", "")
    return c.get("State") == "running" and "health: starting" not in st and "unhealthy" not in st


def status(slug):
    found = containers(slug)
    if not found:
        return {"state": "missing", "progress": 0, "stage": "Progetto non trovato", "seconds": 0}
    cs = without_finished_jobs(found)
    total = len(cs)
    running = sum(1 for c in cs if c.get("State") == "running")
    ready = sum(1 for c in cs if is_ready(c))
    with lock:
        op = ops.get(slug)
        secs = int(time.time() - op_t0[slug]) if op else 0
        if op == "stopping" and running == 0:
            ops.pop(slug, None)
            op = None
        elif op == "starting" and (ready == total or secs > START_GIVEUP):
            ops.pop(slug, None)
            op = None
    if op == "stopping":
        done = total - running
        return {"state": "stopping", "progress": int(done / max(total, 1) * 100), "stage": f"Spegnimento {done}/{total}", "seconds": secs}
    if op == "starting":
        return {"state": "starting", "progress": max(5, int(ready / max(total, 1) * 100)), "stage": f"{ready}/{total} container pronti", "seconds": secs}
    if running == 0:
        return {"state": "stopped", "progress": 0, "stage": "Spento", "seconds": 0}
    if ready == total:
        return {"state": "running", "progress": 100, "stage": f"{total}/{total} attivi", "seconds": 0}
    return {"state": "partial", "progress": int(ready / total * 100), "stage": f"{running}/{total} attivi", "seconds": 0}


def everything():
    code, data = docker("GET", "/containers/json?all=1")
    return data if code == 200 and data else []


def web_service(c):
    labels = c.get("Labels", {})
    href = labels.get("homepage.href", "")
    if not href.startswith(("http://", "https://")):
        return None
    return {"name": labels.get("homepage.name") or service_of(c), "href": href,
            "group": labels.get("homepage.group", ""), "description": labels.get("homepage.description", ""),
            "running": c.get("State") == "running"}


def catalog():
    managed = projects()
    services = {slug: [] for slug in managed}
    tools = []
    for c in everything():
        entry = web_service(c)
        if not entry:
            continue
        slug = c.get("Labels", {}).get("com.docker.compose.project")
        services.get(slug, tools).append(entry)
    for found in [tools, *services.values()]:
        found.sort(key=lambda s: (s["group"], s["name"].lower()))
    return managed, services, tools


def overview():
    managed, services, _ = catalog()
    return {slug: {"name": name, **status(slug), "services": services[slug]} for slug, name in managed.items()}


def begin(slug, op):
    with lock:
        if ops.get(slug):
            return False
        ops[slug] = op
        op_t0[slug] = time.time()
    return True


def start(slug):
    if not begin(slug, "starting"):
        return

    def run():
        try:
            for c in in_start_order(containers(slug)):
                if c.get("State") != "running":
                    wait_for(slug, dependencies(c))
                    docker("POST", f"/containers/{c['Id']}/start")
        except Exception:
            pass

    threading.Thread(target=run, daemon=True).start()


def stop(slug):
    if not begin(slug, "stopping"):
        return

    def run():
        try:
            for c in reversed(in_start_order(containers(slug))):
                if c.get("State") == "running":
                    docker("POST", f"/containers/{c['Id']}/stop?t={STOP_TIMEOUT}")
        except Exception:
            pass

    threading.Thread(target=run, daemon=True).start()


def load_token():
    try:
        with open(TOKEN_FILE) as f:
            token = f.read().strip()
        if token:
            return token
    except FileNotFoundError:
        pass
    token = secrets.token_urlsafe(18)
    with open(os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        f.write(token + "\n")
    return token


def write_dashboard_auth(token):
    digest = base64.b64encode(hashlib.sha1(token.encode()).digest()).decode()
    with open(AUTH_FILE, "w") as f:
        f.write("admin:{SHA}" + digest + "\n")


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "projects-ctl"

    def log_message(self, *a):
        pass

    def _cors(self):
        origin = self.headers.get("Origin", "")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "X-Projects-Token")
        self.end_headers()

    def do_GET(self):
        routes = {"/api/projects": overview, "/api/tools": lambda: catalog()[2]}
        route = routes.get(self.path.split("?")[0])
        if not route:
            return self._send(404, {"error": "not found"})
        try:
            self._send(200, route())
        except Exception as e:
            print("errore:", repr(e))
            self._send(500, {"error": "errore interno"})

    def do_POST(self):
        given = self.headers.get("X-Projects-Token", "")
        if not hmac.compare_digest(given.encode(), TOKEN.encode()):
            return self._send(401, {"error": "codice mancante o errato"})
        parts = self.path.split("?")[0].strip("/").split("/")
        if len(parts) != 4 or parts[:2] != ["api", "projects"] or parts[3] not in ("start", "stop"):
            return self._send(404, {"error": "not found"})
        slug = parts[2]
        try:
            if slug not in projects():
                return self._send(404, {"error": "not found"})
            (start if parts[3] == "start" else stop)(slug)
            self._send(202, status(slug))
        except Exception as e:
            print("errore:", repr(e))
            self._send(500, {"error": "errore interno"})


if __name__ == "__main__":
    TOKEN = load_token()
    write_dashboard_auth(TOKEN)
    http.server.ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
