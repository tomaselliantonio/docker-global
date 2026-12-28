# docker-global

**English** · [Italiano](README.it.md)

A local dashboard for your everyday tools and your own projects, reachable only from your computer: IT-Tools, Excalidraw, Stirling PDF, and a start/stop switch for each project you add. Glass interface with project cards, a command palette (`Ctrl+K`), notifications, a schedule with your events and draggable widgets (focus timer, to-do list, notes, countdown, calendar, class schedule, favourite links, world clocks). Wallpaper, color, blur and zoom are adjustable. The interface and the built-in guide are currently in Italian.

![Home](docs/screenshots/home.jpg)

![Projects](docs/screenshots/progetti.jpg)

![Widgets](docs/screenshots/widget.jpg)

## Requirements

- Docker with Compose v2 (Docker Desktop on Windows and macOS)
- Git, and port 80 free
- Python 3, only to add your projects

Tested on Windows with Docker Desktop. macOS and Linux have not been tested yet.

## Install

```bash
git clone https://github.com/tomaselliantonio/docker-global.git
cd docker-global
docker network create web_network
docker compose up -d --build
```

On Linux, run this before the last command:

```bash
echo "DOCKER_GID=$(stat -c %g /var/run/docker.sock)" >> .env
```

The first run takes a few minutes. Then open:

- **Dashboard:** http://homepage.localhost
- **Guide** (daily use, adding projects, troubleshooting, release history): http://homepage.localhost/guida/

## Security

- Port 80 listens only on your computer (`127.0.0.1`).
- No service uses the Docker socket directly: proxies allow read-only access, plus start and stop for the project button.
- Starting and stopping requires an access code.
- Your projects run on a network separate from the docker-global services.
- The Traefik dashboard (http://traefik.localhost/dashboard/) asks for user `admin` and the access code as password.

### Known limits

- The dashboard has no login. **Never expose port 80 to a network.**
- A container can still reach the pages through your computer (for example with `host.docker.internal`): it can see the dashboard and the project list, but cannot start or stop anything without the code.
- Projects on `web_network` can see each other.
- Traefik can read container details, including environment variables.
- Only run projects you trust.

## More

- [Release history](CHANGELOG.md)
- [How to contribute](CONTRIBUTING.md)
- [Report a vulnerability](SECURITY.md)
- [MIT license](LICENSE). IT-Tools and the fonts have their own licenses: [THIRD-PARTY.md](THIRD-PARTY.md)
