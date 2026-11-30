# Security policy

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub private reporting: open the **Security** tab of this repository and choose **Report a vulnerability**.

Include what you found, how to reproduce it and what an attacker could do. This is a volunteer project, so there is no guaranteed response time.

Only the latest version of the `main` branch receives fixes.

## Scope

docker-global is meant to run on one personal computer, with port 80 bound to `127.0.0.1`.

In scope:

- starting or stopping containers without the access code
- getting more Docker permissions than the socket proxies are meant to allow
- a website opened in the browser reaching or controlling docker-global
- `onboard` overwriting user files or running something the user did not ask for

Already known (see "Known limits" in the [README](README.md#known-limits)), so no report is needed:

- the dashboard has no login
- containers can view the dashboard through the host
- projects on `web_network` can reach each other

Vulnerabilities in third-party software should be reported to their own projects.
