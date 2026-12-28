# Contributing

Issues and pull requests are welcome, in English or Italian. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). For security problems follow [SECURITY.md](SECURITY.md).

## Layout

| Folder | Content |
|---|---|
| `dashboard/` | the web dashboard: plain HTML, CSS and JavaScript, no build step |
| `dashboard/site/widgets/` | dashboard widgets: layout, board, drag and drop, one file per widget in `types/` |
| `guide/` | web guide served at `/guida/` |
| `it-tools/` | build of IT-Tools with the Italian translation |
| `projects-ctl/` | start/stop service and the dashboard API |
| `onboard` | adds a project |
| `scripts/`, `tests/` | release notes and tests |

## Before opening a pull request

```bash
docker compose config -q
python -m unittest discover -s tests
```

With docker-global running, also run the full tests: `python tests/e2e.py`.

## Rules

- No personal data: your settings belong in `docker-compose.override.yml`, `.env` or `local/`, which git ignores.
- `projects-ctl/app.py`, `onboard` and the tests use only the Python standard library.
- Do not mount the Docker socket in new services, and do not widen what the socket proxies allow without explaining why.
- Pin new images to a version.
- Do not load fonts, scripts or styles from external sites.
- When behaviour changes, update the guide and add a line to `CHANGELOG.md` under `## [Non rilasciato]`.
- Work on a branch from `develop` and open the pull request against `develop`. `main` holds released versions only.

## Look and wallpapers

There is one glass style, in `dashboard/site/app.css`. Wallpapers and accent colors are listed in `dashboard/site/js/look.js` and `guide/site/look.js` (a test checks that they match). Only add wallpapers you may redistribute (public domain or CC0), as WebP with a `-mini` thumbnail, and list them in [THIRD-PARTY.md](THIRD-PARTY.md).

## Widgets

Each file in `dashboard/site/widgets/types/` calls `DG.register` with a name, a description, an icon, the allowed sizes (`s`, `m`, `l`) and a `mount` function. Keep what the widget stores in `ctx.data` and call `ctx.save()`. Add a `<script>` for the file in `dashboard/site/index.html`. Colors come from the `--dg-*` variables.

The page is served with a strict Content Security Policy: no inline scripts and no `style` attributes (set `element.style` from JavaScript instead).

## Releasing a version

1. In `CHANGELOG.md`, rename `## [Non rilasciato]` to `## [X.Y.Z] - YYYY-MM-DD`.
2. Check it: `python scripts/release_notes.py vX.Y.Z`.
3. Merge `develop` into `main`, then tag `main` and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.

The `release` workflow runs the tests and publishes the GitHub release with those notes. The web guide reads the same file.

## Updating IT-Tools

Change `IT_TOOLS_COMMIT` in `it-tools/Dockerfile`, check that `italiano.patch` still applies, update `it.yml` for new texts and the commit in [THIRD-PARTY.md](THIRD-PARTY.md).
