import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
HOMEPAGE = (ROOT / "homepage/config/custom.js").read_text(encoding="utf-8")
GUIDE = (ROOT / "guide/site/look.js").read_text(encoding="utf-8")


def block(source, name, brackets):
    pattern = r"var %s = %s(.*?)%s;" % (name, re.escape(brackets[0]), re.escape(brackets[1]))
    return re.search(pattern, source).group(1)


def keys(name):
    return re.findall(r'(?:^|,)\s*"?(#?\w+)"?\s*:', block(HOMEPAGE, name, "{}"))


def items(source, name):
    return re.findall(r'"([^"]+)"', block(source, name, "[]"))


def pairs(source, name):
    return dict(re.findall(r'(\w+):\s*"([^"]+)"', block(source, name, "{}")))


class LookTest(unittest.TestCase):
    def test_same_choices(self):
        for name in ("THEMES", "WALLS", "COLORS"):
            self.assertEqual(keys(name), items(GUIDE, name), name)
        self.assertEqual(items(HOMEPAGE, "PHOTO"), items(GUIDE, "PHOTO"))
        self.assertEqual(pairs(HOMEPAGE, "PHOSPHORS"), pairs(GUIDE, "PHOSPHORS"))

    def test_every_theme_has_its_stylesheets(self):
        for theme in items(GUIDE, "THEMES"):
            for folder in ("homepage/themes", "guide/site"):
                self.assertTrue((ROOT / folder / (theme + ".css")).is_file(), folder + "/" + theme)


if __name__ == "__main__":
    unittest.main()
