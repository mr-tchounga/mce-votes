# Deploy MCE Votes

The vote app is not built into an image. Docker runs the project folder on the server with Node 22 from the `node:22-bookworm` image. The server's own Node is not used. Caddy is a separate image and exposes port 38474; the app's own port is published only on localhost.

The site is served on port **38474**, so the address is `https://yourname.duckdns.org:38474`. Port 38472 stays free for family-tree. On this server, Apache already owns ports 80 and 443, so Caddy cannot take them. Apache proxies `https://mce-vote.duckdns.org/` to the app on `127.0.0.1:3000`. Let’s Encrypt checks the name through DuckDNS for the port-38474 address, and through Apache for the address with no port.

## A free hostname

The server needs a public IP. On a home connection, forward TCP **38474** from the router to the machine.

1. Sign in at [DuckDNS](https://www.duckdns.org).
2. Create a name. You get `yourname.duckdns.org`.
3. Set the current IP to the server’s public IP.
4. That name is `DOMAIN` in the server’s `.env`. The token at the top of the DuckDNS page is `DUCKDNS_API_TOKEN`.

If the public IP changes, update it on the same DuckDNS page.

## On the server

Install Docker Engine and the Compose plugin. Open TCP **38474** in the firewall. Copy the project source and lockfile to the server, for example `~/mce-votes`. Do not copy `.next` or `node_modules` from your machine. On first startup, the container installs dependencies with `npm ci` and builds the app with Node 22. Restarts reuse the build only if the previous build finished successfully and the required Next.js files are still present.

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

## Deploy an update

Update the project files on the server, including `docker-compose.yml`, `docker-entrypoint.sh`, and `package-lock.json`. Run these commands from the project directory. Only the app container is recreated; Caddy and `data/votes.db` are left untouched.

```bash
docker compose stop app &&
  rm -f -- .next/.mce-build-complete &&
  docker compose up -d --no-deps --force-recreate app
```

## Replace the database

Stop the app first so it drops the open connection, put the new `data/votes.db` in place, then recreate only the app container. A plain `restart` can keep the old file handle.

```bash
docker compose stop app
# copy or move the replacement into data/votes.db
docker compose up -d --no-deps --force-recreate app
```

Clear `.next/.mce-build-complete` only when app code also changed and you need a rebuild.

Check that the new container actually runs the script, then follow the startup log:

```bash
docker inspect --format '{{json .Config.Cmd}}' "$(docker compose ps -aq app)"
tail -n 60 -f app.log
```

The command should be `["bash","./docker-entrypoint.sh"]`. If it still contains `bash -c` and an inline script, check the Compose file and any overrides on the server. `docker compose restart app` does not apply changes to the command. The new script logs `No complete Next.js build; clearing generated output` when it needs to rebuild; `app.log` also retains earlier runs.

Once startup finishes, confirm the local upstream responds before testing the public URL:

```bash
curl -fsS -o /dev/null http://127.0.0.1:3000/api/public
curl -fsS -o /dev/null "https://yourname.duckdns.org/api/public"
```

## If it will not start

If a new timestamp appears in `app.log` before `Serving on 0.0.0.0:3000`, startup began again. Before recreating the app again, check whether it is still installing or building, or whether Docker stopped it:

```bash
app_id="$(docker compose ps -aq app)"
docker inspect --format 'status={{.State.Status}} restarts={{.RestartCount}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' "$app_id"
docker compose top app
docker events --since 30m --until "$(date -u +%FT%TZ)" \
  --filter "container=$(docker inspect --format '{{.Name}}' "$app_id" | cut -c2-)" \
  --filter event=die --filter event=kill --filter event=oom --filter event=restart
```

`npm ci` may be quiet while downloading dependencies. A running install or build needs to finish before the app can accept requests. Look for an `oom` event or an unexpected `die` event if startup keeps restarting without a build error in `app.log`.

- `app.log` repeatedly says `ENOENT` for `.next/server/preview-props.json`: Next.js is trying to start with incomplete build output. Copy the updated `docker-compose.yml` and `docker-entrypoint.sh` to the server and follow **Deploy an update** above. If you only have the old deployment files, stop `app`, remove the generated `.next` directory, then run `docker compose up -d --no-deps app` to rebuild it.
- The build fails prerendering `/` with `Cannot destructure property 'data'`: check that `app/page.js` is the public `Welcome` page. Copying `app/admin/page.js` into that location triggers this error because the admin page needs the `/admin` layout. Restore the public page from the repository before rebuilding.
- `app.log` says `next: not found`: confirm the updated `docker-compose.yml`, `docker-entrypoint.sh` and `package-lock.json` are on the server, then follow **Deploy an update** and check `app.log` for installation or build errors.
- `app.log` says `Bus error`: this machine cannot run Next's native compiler. Compose sets `NEXT_TEST_WASM=1` and builds with `next build --webpack`, which uses the WASM compiler instead.
- `failed to bind host port 0.0.0.0:38474`: something else is already using that port. Family-tree uses 38472, so 38474 should be free.
- The page does not load: the firewall or the home router is not forwarding TCP 38474, or DuckDNS still points at an old IP.
- The lock is not trusted yet: Caddy is still asking DuckDNS for the certificate. Check `docker compose logs caddy`.
