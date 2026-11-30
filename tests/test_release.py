import importlib.util
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("release_notes", os.path.join(ROOT, "scripts", "release_notes.py"))
release_notes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release_notes)

SAMPLE = """# Cronologia

## [Non rilasciato]
- in arrivo

## [1.1.0] - 2027-01-02
### Aggiunto
- cosa nuova

## [1.0.0] - 2026-11-30
- prima
"""


class Notes(unittest.TestCase):
    def test_only_the_requested_version(self):
        self.assertEqual(release_notes.notes(SAMPLE, "v1.1.0"), "### Aggiunto\n- cosa nuova")

    def test_missing_version_fails(self):
        with self.assertRaises(ValueError):
            release_notes.notes(SAMPLE, "v9.9.9")

    def test_real_changelog_is_valid(self):
        with open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8") as f:
            found = release_notes.releases(f.read())
        self.assertTrue(found)
        versions = [tuple(map(int, v.split("."))) for v, _, _ in found]
        self.assertEqual(versions, sorted(set(versions), reverse=True), "versioni in ordine e senza doppioni")
        self.assertTrue(all(body for _, _, body in found))
        self.assertTrue(all(re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) for _, d, _ in found))


if __name__ == "__main__":
    unittest.main()
