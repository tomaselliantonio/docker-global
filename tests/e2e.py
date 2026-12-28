#!/usr/bin/env python3
import base64, http.server, json, os, shutil, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = tempfile.mkdtemp(prefix="obtest-")


def make(name, files):
    d = os.path.join(BASE, name)
    for rel, text in files.items():
        path = os.path.join(d, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "w", encoding="utf-8").write(text)
    return d


def onboard(*args):
    return subprocess.run([sys.executable, os.path.join(REPO, "onboard"), *args], capture_output=True, text=True,
                          encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})


def fetch(host, path="/", method="GET", headers=None):
    req = urllib.request.Request("http://127.0.0.1" + path, method=method, headers={"Host": host, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:
        return 0, str(e)


def wait(host, text, seconds=180):
    end = time.time() + seconds
    last = None
    while time.time() < end:
        last = fetch(host)
        if last[0] == 200 and text in last[1]:
            return True
        time.sleep(3)
    print("   ultima risposta:", last[0], last[1][:200])
    return False


results = []


def check(label, ok, detail=""):
    results.append(ok)
    print(("OK   " if ok else "FAIL ") + label + ("" if ok else "\n" + detail[-1500:]))


static = make("obtest-static", {"index.html": "ciao-statico", ".env": "SEGRETO=1"})
node = make("obtest-node", {
    "package.json": json.dumps({"name": "x", "version": "1.0.0", "scripts": {"dev": "node s.js"}}),
    "s.js": "require('http').createServer((q,r)=>r.end('ciao-node')).listen(process.env.PORT,process.env.HOST)",
})
multi = make("obtest-multi", {
    "docker-compose.yml": """services:
  web:
    image: nginx:stable-alpine
    expose: ["80"]
    depends_on:
      zeta:
        condition: service_healthy
  zeta:
    image: nginx:stable-alpine
    healthcheck:
      test: ["CMD", "true"]
      interval: 2s
""",
    "docker-compose.override.yml": "services:\n  web:\n    environment:\n      - MIO=1\n",
})


class Host(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.end_headers(); self.wfile.write(b"ciao-host")

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), Host)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url_dir = os.path.join(REPO, "local", "projects", "obtest-url")
try:
    for label, args, host, text in [
        ("statico", [static], "obtest-static.localhost", "ciao-statico"),
        ("node", [node], "obtest-node.localhost", "ciao-node"),
        ("compose con override proprio", [multi], "obtest-multi.localhost", "nginx"),
        ("programma sul PC (--url)", ["--url", "8765", "--name", "obtest-url"], "obtest-url.localhost", "ciao-host"),
    ]:
        r = onboard(*args)
        check(f"avvio {label}", r.returncode == 0, r.stdout + r.stderr)
        check(f"pagina {label}", wait(host, text))
    check("file nascosti non serviti", fetch("obtest-static.localhost", "/.env")[0] == 404)
    env = subprocess.run(["docker", "inspect", "obtest-multi-web-1", "--format", "{{.Config.Env}}"], capture_output=True, text=True).stdout
    check("override dell'utente rispettato", "MIO=1" in env, env)
    check("rilancio di onboard senza errori", onboard(static).returncode == 0)

    guide = fetch("homepage.localhost", "/guida/")
    check("guida raggiungibile", guide[0] == 200 and "Per iniziare" in guide[1], str(guide[0]))
    for path in ("/guida/guide.css", "/guida/look.js", "/guida/app.js", "/guida/CHANGELOG.md", "/guida/fonts/jetbrains-mono-400-normal.woff2"):
        check("guida " + path, fetch("homepage.localhost", path)[0] == 200)
    for path in ("/app.css", "/js/core.js", "/js/shell.js", "/widgets/board.js", "/widgets/widgets.css", "/wallpapers/lago.webp"):
        check("dashboard " + path, fetch("homepage.localhost", path)[0] == 200)
    for name in ("tools", "draw", "pdf", "homepage"):
        check(f"pagina {name}", fetch(name + ".localhost")[0] == 200)

    code = subprocess.run(["docker", "exec", "projects_ctl", "cat", "/data/token"], capture_output=True, text=True).stdout.strip()
    basic = lambda password: {"Authorization": "Basic " + base64.b64encode(f"admin:{password}".encode()).decode()}
    check("dashboard Traefik chiede la password", fetch("traefik.localhost", "/dashboard/")[0] == 401)
    check("dashboard Traefik rifiuta password errata", fetch("traefik.localhost", "/api/rawdata", headers=basic("x"))[0] == 401)
    check("dashboard Traefik si apre col codice", fetch("traefik.localhost", "/dashboard/", headers=basic(code))[0] == 200)

    b = subprocess.run(["docker", "compose", "up", "-d", "--build", "projects-ctl"], cwd=REPO, capture_output=True, text=True, errors="replace")
    check("ricostruito projects-ctl", b.returncode == 0, b.stderr)
    time.sleep(4)
    ctl = "proj-ctl.localhost"
    data = json.loads(fetch(ctl, "/api/projects")[1] or "{}")
    mine = sorted(k for k in data if k.startswith("obtest-"))
    check("progetti rilevati da soli", mine == ["obtest-multi", "obtest-node", "obtest-static", "obtest-url"], str(list(data)))
    print("   progetti elencati in totale:", len(data))
    token = subprocess.run(["docker", "exec", "projects_ctl", "cat", "/data/token"], capture_output=True, text=True).stdout.strip()
    H = {"X-Projects-Token": token}
    check("strumenti elencati", "IT-Tools" in fetch(ctl, "/api/tools")[1])
    check("codice errato rifiutato", fetch(ctl, "/api/projects/obtest-multi/stop", "POST", {"X-Projects-Token": "sbagliato"})[0] == 401)

    def state(want):
        for _ in range(60):
            s = json.loads(fetch(ctl, "/api/projects")[1])["obtest-multi"]["state"]
            if s == want:
                return True
            time.sleep(1)
        return False

    check("spegni", fetch(ctl, "/api/projects/obtest-multi/stop", "POST", H)[0] == 202 and state("stopped"))
    check("accendi", fetch(ctl, "/api/projects/obtest-multi/start", "POST", H)[0] == 202 and state("running"))
    times = [subprocess.run(["docker", "inspect", f"obtest-multi-{s}-1", "--format", "{{.State.StartedAt}}"], capture_output=True, text=True).stdout for s in ("zeta", "web")]
    check("dipendenza avviata per prima", times[0] < times[1], str(times))
    check("progetto non gestito rifiutato", fetch(ctl, "/api/projects/docker-global/stop", "POST", H)[0] == 404)
    check("POST senza codice rifiutato", fetch(ctl, "/api/projects/obtest-multi/stop", "POST")[0] == 401)
finally:
    srv.shutdown()
    for name in ("obtest-static", "obtest-node", "obtest-multi", "obtest-url"):
        subprocess.run(["docker", "compose", "-p", name, "down", "-v"], capture_output=True)
    shutil.rmtree(url_dir, ignore_errors=True)
    try:
        os.rmdir(os.path.dirname(url_dir))
    except OSError:
        pass
    shutil.rmtree(BASE, ignore_errors=True)
print(f"\n{sum(results)}/{len(results)} superati")
sys.exit(0 if all(results) else 1)
