import json
import os
import subprocess
import sys
import tempfile
import unittest

ONBOARD = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "onboard")


class OnboardPreview(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def project(self, files, name="prova"):
        folder = os.path.join(self.tmp.name, name)
        os.makedirs(folder, exist_ok=True)
        for rel, text in files.items():
            path = os.path.join(folder, rel)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
        return folder

    def run_onboard(self, *args):
        return subprocess.run([sys.executable, ONBOARD, *args, "--dry-run"], capture_output=True, text=True,
                              encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    def assert_preview(self, files, expected, *args):
        result = self.run_onboard(self.project(files), *args)
        self.assertEqual(result.returncode, 0, result.stderr)
        for text in expected:
            self.assertIn(text, result.stdout)
        return result.stdout

    def test_vite(self):
        package = {"scripts": {"dev": "vite"}, "devDependencies": {"vite": "5"}}
        self.assert_preview({"package.json": json.dumps(package)}, ["--host 0.0.0.0 --port 5173", "npm install --no-package-lock"])

    def test_vite_custom_port(self):
        package = {"scripts": {"dev": "vite"}}
        self.assert_preview({"package.json": json.dumps(package)}, ["--port 6000", "PORT=6000"], "--port", "6000")

    def test_next_with_pnpm(self):
        package = {"scripts": {"dev": "next dev"}, "dependencies": {"next": "15"}}
        self.assert_preview({"package.json": json.dumps(package), "pnpm-lock.yaml": ""}, ["pnpm run dev -H 0.0.0.0"])

    def test_npm_lockfile_is_respected(self):
        package = {"scripts": {"dev": "node s.js"}}
        self.assert_preview({"package.json": json.dumps(package), "package-lock.json": "{}"}, ["npm ci ||"])

    def test_yarn_does_not_rewrite_the_lockfile(self):
        package = {"scripts": {"dev": "node s.js"}}
        self.assert_preview({"package.json": json.dumps(package), "yarn.lock": ""},
                            ["--frozen-lockfile", "--pure-lockfile", "COREPACK_ENABLE_AUTO_PIN=0"])

    def test_php_without_public_folder_hides_private_files(self):
        self.assert_preview({"index.php": "<?php"}, ["/dg/router.php", "sql|sqlite3?", "http_response_code(404)"])

    def test_django(self):
        self.assert_preview({"manage.py": ""}, ["runserver 0.0.0.0:8000"])

    def test_php_public_folder(self):
        out = self.assert_preview({"public/index.php": "<?php"}, ["-t public"])
        self.assertNotIn("router.php", out)

    def test_dockerfile(self):
        self.assert_preview({"Dockerfile": "FROM scratch\nEXPOSE 4321\n"}, ["build: .", "server.port=4321"])

    def test_static_site_hides_dot_files(self):
        self.assert_preview({"index.html": "ok"}, ["location ~*", "sql|sqlite3?", "return 404"])

    def test_manual_command_escapes_dollar(self):
        out = self.assert_preview({"main.go": ""}, ["go run . $$X"],
                                  "--image", "golang:alpine", "--command", "go run . $X", "--port", "9000")
        self.assertIn("docker-global.project=Prova", out)

    def test_unknown_type_explains_what_to_do(self):
        result = self.run_onboard(self.project({"a.txt": ""}))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--image", result.stderr)

    def test_url_mode(self):
        result = self.run_onboard("--url", "http://localhost:8765", "--name", "Mio App")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("TCP:host.docker.internal:8765", result.stdout)
        self.assertIn("mio-app.localhost", result.stdout)

    def test_url_rejects_other_hosts(self):
        self.assertNotEqual(self.run_onboard("--url", "http://example.com:80", "--name", "x").returncode, 0)

    def test_group_cannot_break_routing_rules(self):
        folder = self.project({"index.html": "ok"})
        self.assertNotEqual(self.run_onboard(folder, "--group", "a`b").returncode, 0)

    def test_dry_run_writes_nothing(self):
        folder = self.project({"index.html": "ok"})
        self.run_onboard(folder)
        self.assertEqual(os.listdir(folder), ["index.html"])


if __name__ == "__main__":
    unittest.main()
