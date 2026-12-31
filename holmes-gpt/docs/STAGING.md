# Staging

`https://staging.ernestholmes.us`, on kamatera1, behind a password. Changes are
checked here before anything goes to live.

> **Status: installed and running**, since 2026-12-29. The one-time setup below
> has been done on kamatera1; it is kept as a record of how staging was built
> and as the recipe for rebuilding it. Do not run it again on this host without
> reading the warning on that section — some of its steps overwrite what is
> already there.
>
> Certbot rewrote `/etc/nginx/sites-available/staging.ernestholmes.us.conf` on
> the server when it issued the certificate, so the copy in this repository is
> no longer what the host runs. Do not copy it over the server's file.

## What is separate from live

|                  | Live                       | Staging                           |
| ---------------- | -------------------------- | --------------------------------- |
| Address          | `ernestholmes.us`          | `staging.ernestholmes.us`         |
| Compose file     | `docker-compose.yml`       | `docker-compose.staging.yml`      |
| Server directory | `/srv/projects/holmes-gpt` | `/srv/projects/afterword-staging` |
| Container        | `holmes-gpt`               | `afterword-staging`               |
| Port (loopback)  | 5544                       | 5545                              |
| Database volume  | `holmes-gpt-data`          | `afterword-staging-data`          |
| Image tag        | `latest`                   | `staging-<sha>`                   |
| Teacher indexes  | its own `packs/`           | its own `packs/`                  |

Nothing in this setup writes to live's directory.

## Deploying a branch

```sh
gh workflow run deploy-staging.yml --ref <branch>
```

It runs the type check and tests, builds that commit, and starts it on staging.
It stops if a teacher index is missing. Live is not restarted.

The branch must contain `docker-compose.staging.yml` and the workflow, so merge
`main` into an older branch first.

## One-time setup

**Already done on kamatera1 (2026-12-29). Do not re-run these on this host.**
Kept for the record and for rebuilding staging elsewhere. Step 4 truncates the
files it creates, and step 5 as written erases the site password. To change a
secret on the running host, see "Changing a secret" below.

In this order. Server commands run on kamatera1 as root.

**1. DNS.** In Cloudflare, add `staging` for `ernestholmes.us`, pointing where
the main record points. Leave it "DNS only" until step 6 has worked.

**2. Server directory.**

```sh
install -d -m 0750 -o root -g actions-runner /srv/projects/afterword-staging
install -d -m 0750 -o root -g actions-runner /srv/projects/afterword-staging/secrets
```

**3. Teacher indexes.** From `holmes-gpt/` on a machine with access to the
private packs:

```sh
PACKS_DIR=/tmp/afterword-packs ./scripts/sync-packs.sh
rsync -rt /tmp/afterword-packs/ kamatera1:/srv/projects/afterword-staging/packs/
ssh kamatera1 'chmod -R a+rX /srv/projects/afterword-staging/packs'
```

Live needs its own copy in `/srv/projects/holmes-gpt/packs` before its next
deploy; that is a change to live, so it waits for that decision.

**4. Admin password and API key.** The password is generated on the server, so
it is never shown or pasted anywhere. The key is a copy of live's.

```sh
D=/srv/projects/afterword-staging
install -m 0640 -o root -g actions-runner /dev/null $D/.env
echo "ADMIN_PASSWORD=$(openssl rand -hex 16)" > $D/.env
install -m 0400 -o 1001 -g root \
  /srv/projects/holmes-gpt/secrets/anthropic_api_key $D/secrets/anthropic_api_key
```

Staging therefore spends from live's budget, held down by its daily limits
below. If the key is ever replaced, replace it in both places.

**5. Site password.** Prompts for it. The `-c` creates the file and discards
any password already in it, so it belongs only to a first install.

```sh
htpasswd -B -c /etc/nginx/.htpasswd-afterword-staging afterword
chown root:www-data /etc/nginx/.htpasswd-afterword-staging
chmod 0640 /etc/nginx/.htpasswd-afterword-staging
```

**6. nginx and the certificate.** Copy
`deploy/nginx/staging.ernestholmes.us.conf` to `/etc/nginx/sites-available/`,
then:

```sh
ln -s ../sites-available/staging.ernestholmes.us.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d staging.ernestholmes.us --redirect
```

`nginx -t` guards every site on this host. If it fails, remove the link and
reload nothing.

**7. Proxy.** Turn the Cloudflare record to "Proxied", to match live.

**8. First deploy**, with the command above.

## Guardrails

- **Spending:** 150 questions and 400,000 tokens a day for all visitors, about ten
  cents. The key is shared with live, so its spend limit covers both.
- **Access:** a password on every page, slowed to 5 requests a second per address.
- **Spillover:** its own network, database and packs. The container is
  read-only apart from its database, has no Linux capabilities, and is capped at
  320 MB, one CPU and 200 processes.

The daily counts are in memory and restart from zero when the container does.

## Changing a secret

On a host where staging already runs. None of these are in the repository, and
none can be read back.

```sh
# Site password. No -c, so the file and its single afterword user are kept.
ssh kamatera1 'htpasswd -B /etc/nginx/.htpasswd-afterword-staging afterword'
```

nginx reads that file per request, so no reload is needed.

`ADMIN_PASSWORD` lives in `/srv/projects/afterword-staging/.env` and the
Anthropic key in `secrets/anthropic_api_key`; edit either, then restart with
`docker restart afterword-staging`.

## Memory

With all three indexes loaded the app uses about 180 MB (measured on a Mac,
2026-12-28). The live build of 2026-11-19 has no indexes and used 18 MB. The host
had about 390 MB available that day, so once live is also on the new version,
running both leaves little room. Stop staging when nobody is testing:

```sh
docker stop afterword-staging     # and docker start to bring it back
```

## Checking it

- `curl -I https://staging.ernestholmes.us` answers `401` without the password.
- With the password: the page loads, each teacher answers, and Hopkins and Eddy
  quote with a citation.
- The reply header `x-holmes-model` names the model you expect.
- `docker logs afterword-staging` shows no missing-index warning.
- `https://ernestholmes.us` still loads.

## Going to live

Live is a separate decision and a separate workflow
(`docker-build-push.yml`, run on `main`). Before the first live deploy, check
that the host can pull `ghcr.io/afterword-ai/afterword`: that workflow does not
sign in on the server, and live was last deployed under the older
`ghcr.io/netdevs-net/holmes-gpt` name.

To be able to go back, note the running image first
(`docker inspect -f '{{.Image}}' holmes-gpt`) and keep it on the host.

## Going back to the previous version

Each deploy labels the version it replaces `prev`. Run these on the server, from an up-to-date checkout's `holmes-gpt/`. Do
not use the `docker-compose.yml` in `/srv/projects/holmes-gpt`: it is an old copy
that starts the old image.

For live:

```bash
docker tag ghcr.io/afterword-ai/afterword:prev ghcr.io/afterword-ai/afterword:latest
docker compose -f docker-compose.yml \
  --project-directory /srv/projects/holmes-gpt up -d
```

For staging:

```bash
STAGING_IMAGE=afterword-staging:prev docker compose -f docker-compose.staging.yml \
  --project-directory /srv/projects/afterword-staging up -d
```

This swaps the code only; the data volumes stay as they are.

## Removing staging

```sh
docker compose -p afterword-staging down
rm /etc/nginx/sites-enabled/staging.ernestholmes.us.conf
nginx -t && systemctl reload nginx
```

That keeps the staging database.
