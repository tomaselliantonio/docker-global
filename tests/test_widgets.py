import pathlib
import re
import shutil
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
WIDGETS = ROOT / "homepage/widgets"
LOADER = (ROOT / "homepage/config/custom.js").read_text(encoding="utf-8")

SCRIPT = """
const assert = require("assert");
const L = require(process.argv[1]);
const types = { note: { sizes: ["m", "s", "l"] }, timer: { sizes: ["s"], single: true } };
const note = (id, x, y, size = "m") => ({ id, type: "note", size, x, y });

const items = [note("a", 0, 0, "l")];
assert.ok(!L.fits(items, { x: 1, y: 1, w: 1, h: 1 }, 4));
assert.ok(L.fits(items, { x: 2, y: 0, w: 2, h: 1 }, 4));
assert.ok(L.fits(items, { x: 0, y: 0, w: 2, h: 2 }, 4, "a"));
assert.ok(!L.fits(items, { x: 3, y: 0, w: 2, h: 1 }, 4));
assert.deepStrictEqual(L.firstFree(items, "m", 4), { x: 2, y: 0 });

const row = [note("a", 0, 0, "s"), note("b", 1, 0, "s")];
assert.deepStrictEqual(L.step(row, row[0], 1, 0, 4), { x: 2, y: 0 });
assert.strictEqual(L.step(row, row[0], -1, 0, 4), null);

const narrow = L.compact([note("b", 2, 0), note("a", 0, 0)], 2);
assert.deepStrictEqual(narrow.map(i => [i.id, i.x, i.y]), [["a", 0, 0], ["b", 0, 1]]);

const clean = L.clean([
  note("a", 0, 0), note("b", 1, 0), note("a", 2, 2), note("c", "x", 9, "xl"),
  { id: "d", type: "sconosciuto" }, { id: "e", type: "timer", size: "s", x: 3, y: 3 },
  { id: "f", type: "timer", size: "s", x: 0, y: 5 }, null
], types);
assert.deepStrictEqual(clean.map(i => i.id), ["a", "b", "c", "e"]);
clean.forEach((i, n) => assert.ok(L.fits(clean.slice(0, n), L.rect(i), 4)));
assert.deepStrictEqual(L.clean("rotto", types), []);
"""


class WidgetsTest(unittest.TestCase):
    def test_every_widget_is_loaded(self):
        listed = re.search(r"var FILES = \[(.*?)\];", LOADER).group(1)
        files = {path.relative_to(WIDGETS).with_suffix("").as_posix() for path in WIDGETS.rglob("*.js")}
        self.assertEqual(set(re.findall(r'"([^"]+)"', listed)), files)

    @unittest.skipUnless(shutil.which("node"), "serve Node.js")
    def test_layout(self):
        result = subprocess.run(["node", "-e", SCRIPT, str(WIDGETS / "layout.js")], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
