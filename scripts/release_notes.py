#!/usr/bin/env python3
import os
import re
import sys

CHANGELOG = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "CHANGELOG.md")
HEADING = re.compile(r"^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})\s*$")


def releases(text):
    found = []
    for line in text.splitlines():
        match = HEADING.match(line)
        if match:
            found.append([match.group(1), match.group(2), []])
        elif line.startswith("## "):
            found.append([None, None, []])
        elif found:
            found[-1][2].append(line)
    return [(v, d, "\n".join(body).strip()) for v, d, body in found if v]


def notes(text, tag):
    version = tag[1:] if tag.startswith("v") else tag
    for found, _, body in releases(text):
        if found == version and body:
            return body
    raise ValueError(f"versione {version} assente o vuota in CHANGELOG.md")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Uso: python scripts/release_notes.py v1.0.0")
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        with open(CHANGELOG, encoding="utf-8") as f:
            print(notes(f.read(), sys.argv[1]))
    except ValueError as e:
        sys.exit(str(e))
