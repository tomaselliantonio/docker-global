import http.client
import http.server
import importlib.util
import os
import tempfile
import threading
import unittest

APP = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "projects-ctl", "app.py")
spec = importlib.util.spec_from_file_location("projects_ctl_app", APP)
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)


def container(service, depends_on=""):
    return {"Id": service, "Labels": {"com.docker.compose.service": service,
                                      "com.docker.compose.depends_on": depends_on}}


class StartOrder(unittest.TestCase):
    def names(self, containers):
        return [app.service_of(c) for c in app.in_start_order(containers)]

    def test_dependencies_come_first(self):
        cs = [container("web", "api:service_started:false"), container("api", "zdb:service_healthy:false"), container("zdb")]
        self.assertEqual(self.names(cs), ["zdb", "api", "web"])

    def test_circular_dependencies_do_not_block(self):
        cs = [container("a", "b:service_started"), container("b", "a:service_started")]
        self.assertEqual(sorted(self.names(cs)), ["a", "b"])

    def test_condition_is_read(self):
        self.assertEqual(app.dependencies(container("web", "db:service_healthy:false")), {"db": "service_healthy"})


def running(service, status="Up 2 minutes", state="running", depends_on="", oneoff="False"):
    c = container(service, depends_on)
    c.update(State=state, Status=status)
    c["Labels"]["com.docker.compose.oneoff"] = oneoff
    return c


class Status(unittest.TestCase):
    def state(self, found):
        original = app.find
        self.addCleanup(lambda: setattr(app, "find", original))
        app.find = lambda label: found
        return app.status("lavori")["state"]

    def job(self, status):
        return [running("web", depends_on="migrate:service_completed_successfully:false"),
                running("migrate", status, "exited")]

    def test_finished_job_does_not_make_the_project_partial(self):
        self.assertEqual(self.state(self.job("Exited (0) 1 minute ago")), "running")

    def test_failed_job_makes_the_project_partial(self):
        self.assertEqual(self.state(self.job("Exited (1) 1 minute ago")), "partial")

    def test_stopped_project_with_job(self):
        found = self.job("Exited (0) 1 minute ago")
        found[0].update(State="exited", Status="Exited (0) 1 second ago")
        self.assertEqual(self.state(found), "stopped")

    def test_one_off_containers_are_ignored(self):
        extra = running("web", "Exited (0) 1 day ago", "exited", oneoff="True")
        self.assertEqual(self.state([running("web"), extra]), "running")
        self.assertEqual(len(app.containers("mio")), 1)


class Token(unittest.TestCase):
    def test_created_once_then_reused(self):
        with tempfile.TemporaryDirectory() as folder:
            app.TOKEN_FILE = os.path.join(folder, "token")
            first = app.load_token()
            self.assertGreaterEqual(len(first), 20)
            self.assertEqual(app.load_token(), first)


class DashboardAuth(unittest.TestCase):
    def test_htpasswd_line(self):
        with tempfile.TemporaryDirectory() as folder:
            app.AUTH_FILE = os.path.join(folder, "users")
            app.write_dashboard_auth("password")
            with open(app.AUTH_FILE) as f:
                self.assertEqual(f.read(), "admin:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=\n")


class Api(unittest.TestCase):
    TOKEN = "codice-di-prova"

    def setUp(self):
        self.calls = []
        originals = app.PROJECTS, app.docker, app.find
        self.addCleanup(lambda: setattr_all(originals))
        app.TOKEN = self.TOKEN
        app.PROJECTS = {"mio": "Mio"}
        app.find = lambda label: []
        app.docker = lambda method, path: self.calls.append((method, path)) or (204, None)
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request(method, path, headers=headers or {})
        response = conn.getresponse()
        response.read()
        conn.close()
        return response

    def test_post_without_token_is_refused(self):
        self.assertEqual(self.request("POST", "/api/projects/mio/stop").status, 401)
        self.assertEqual(self.calls, [])

    def test_post_with_wrong_token_is_refused(self):
        self.assertEqual(self.request("POST", "/api/projects/mio/stop", {"X-Projects-Token": "no"}).status, 401)

    def test_unknown_project_is_refused(self):
        headers = {"X-Projects-Token": self.TOKEN}
        self.assertEqual(self.request("POST", "/api/projects/altro/stop", headers).status, 404)

    def test_valid_request_is_accepted(self):
        headers = {"X-Projects-Token": self.TOKEN}
        self.assertEqual(self.request("POST", "/api/projects/mio/stop", headers).status, 202)

    def test_other_sites_get_no_cors_permission(self):
        response = self.request("OPTIONS", "/api/projects/mio/stop", {"Origin": "http://example.com"})
        self.assertIsNone(response.getheader("Access-Control-Allow-Origin"))


def setattr_all(originals):
    app.PROJECTS, app.docker, app.find = originals


if __name__ == "__main__":
    unittest.main()
