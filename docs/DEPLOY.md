# Deploy MCE Votes

The vote app is not built into an image. Docker runs the project folder on the server with Node 22 from the `node:22-bookworm` image. The server's own Node is not used. Caddy is a separate image. It is the only published port.

The site is served on port **38474**, so the address is `https://yourname.duckdns.org:38474`. Port 38472 stays free for family-tree. On this server, Apache already owns ports 80 and 443, so Caddy cannot take them. Apache proxies `https://mce-vote.duckdns.org/` to the app on `127.0.0.1:3000`. Let’s Encrypt checks the name through DuckDNS for the port-38474 address, and through Apache for the address with no port.

## A free hostname

The server needs a public IP. On a home connection, forward TCP **38474** from the router to the machine.

1. Sign in at [DuckDNS](https://www.duckdns.org).
2. Create a name. You get `yourname.duckdns.org`.
3. Set the current IP to the server’s public IP.
4. That name is `DOMAIN` in the server’s `.env`. The token at the top of the DuckDNS page is `DUCKDNS_API_TOKEN`.

If the public IP changes, update it on the same DuckDNS page.

## On the server

Install Docker Engine and the Compose plugin. Open TCP **38474** in the firewall. Copy this project to the server, for example `~/mce-votes`. Do not run `npm install` with the server's system Node. The first `docker compose up -d` installs dependencies and, if `.next` is missing, builds the app inside the Node 22 container. A `node_modules` folder copied from a Mac will not run; delete it and let the container install again. After you change the app, remove `.next` and run `docker compose up -d` again so it rebuilds.

Create `.env` next to `docker-compose.yml` (or copy `.env.example`):

```bash
ADMIN_KEY=a-long-admin-key
SESSION_SECRET=at-least-32-random-characters
DOMAIN=yourname.duckdns.org
DUCKDNS_API_TOKEN=the-token-from-the-top-of-the-duckdns-page
```

`ADMIN_KEY` is at least 8 characters. `SESSION_SECRET` is at least 32. Leave `DATABASE_URL` empty so votes stay in `data/votes.db` inside this folder.

Start it. The first time, Compose builds the Caddy image (the DuckDNS plugin). That takes a few minutes. Later starts reuse it.

```bash
docker compose up -d
```

The app also listens on `127.0.0.1:3000` on the host, which is what Apache proxies. Caddy still publishes **38474**. When the app is healthy and Caddy is running, wait a minute for the certificate, then open:

```text
https://yourname.duckdns.org:38474
```

## If it will not start

- `app.log` says `next: not found`: the running container is an old one, started before dependencies existed. Copy this `docker-compose.yml` to the server, then `docker compose up -d --force-recreate`. The new container installs and builds with Node 22. Follow `app.log` until it says `Serving on 0.0.0.0:3000`.
- `app.log` says `Bus error`: this machine cannot run Next's native compiler. Compose sets `NEXT_TEST_WASM=1` and builds with `next build --webpack`, which uses the WASM compiler instead.
- `failed to bind host port 0.0.0.0:38474`: something else is already using that port. Family-tree uses 38472, so 38474 should be free.
- The page does not load: the firewall or the home router is not forwarding TCP 38474, or DuckDNS still points at an old IP.
- The lock is not trusted yet: Caddy is still asking DuckDNS for the certificate. Check `docker compose logs caddy`.
