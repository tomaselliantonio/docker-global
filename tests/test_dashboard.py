import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = ROOT / "dashboard/site"
INDEX = (SITE / "index.html").read_text(encoding="utf-8")
LOOK = (SITE / "js/look.js").read_text(encoding="utf-8")
GUIDE = (ROOT / "guide/site/look.js").read_text(encoding="utf-8")


def block(source, name, brackets):
    pattern = r"var %s = %s(.*?)%s;" % (name, re.escape(brackets[0]), re.escape(brackets[1]))
    return re.search(pattern, source).group(1)


class DashboardTest(unittest.TestCase):
    def test_every_script_is_loaded_and_exists(self):
        listed = set(re.findall(r'<script src="/([^"]+)"', INDEX))
        files = {path.relative_to(SITE).as_posix() for path in SITE.rglob("*.js")}
        self.assertEqual(listed, files)

    def test_guide_knows_the_same_choices(self):
        for name in ("WALLS", "COLORS"):
            keys = re.findall(r'(?:^|,)\s*"?(#?\w+)"?\s*:', block(LOOK, name, "{}"))
            self.assertEqual(keys, re.findall(r'"([^"]+)"', block(GUIDE, name, "[]")), name)

    def test_every_wallpaper_has_its_images(self):
        for wall in re.findall(r'"([^"]+)"', block(GUIDE, "WALLS", "[]")):
            for name in (wall + ".webp", wall + "-mini.webp"):
                self.assertTrue((SITE / "wallpapers" / name).is_file(), name)


if __name__ == "__main__":
    unittest.main()
