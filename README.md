<p align="center">
	<img src="static/brand/vending-operations-logo.png" alt="Vending Operations logo" width="180" />
</p>

<h1 align="center">Vending Operations Portal</h1>

<p align="center">
  A responsive operations portal for vending businesses with passive, old-school machines.<br>
	<strong>VOP</strong>, for short — vending operations, proven by physical counts.
</p>

Employees physically count stock during service visits; the portal never claims live machine telemetry.

It tracks cities, physical locations, multiple machines per location, location reserve stock, slot stock, product purchase/selling prices, refill planning, cash collection, issues, employee accounts, and immutable attributed audit history.

## Portal preview

### Fleet overview

![Desktop fleet overview showing operational and financial priorities](static/screenshots/overview-desktop.png)

### Mobile service workflow

<details>
	<summary>View mobile service workflow</summary>
	<p align="center">
		<img src="static/screenshots/service-mobile.png" alt="Mobile physical count and refill workflow" width="390" />
	</p>
</details>

## Run locally without Cloudflare login

Requirements: Bun and Node-compatible system tooling.

```sh
bun install
cp .env.example .env
bunx wrangler d1 migrations apply DB --local
bun run db:seed       # optional realistic estate data
bun run dev
```

Set `ORIGIN=http://localhost:5173` and a high-entropy `BETTER_AUTH_SECRET` of at least 32 characters in `.env`. Open `http://localhost:5173`; a fresh database starts with the one-time first-employee setup.

Wrangler’s local D1 emulator stores data under `.wrangler/state`. Local development needs no Cloudflare account, login, account ID, database ID, or API token.

## Verification

```sh
bun run lint
bun run check
bun test
bun run build
```

## Move the same app to hosted D1

No application rewrite is needed. Create a hosted D1 database, add its `database_name` and `database_id` to the existing `DB` binding in `wrangler.jsonc`, configure production auth values, and apply the same migrations remotely.

```sh
bunx wrangler login
bunx wrangler d1 create vending-operations
bunx wrangler secret put BETTER_AUTH_SECRET
bunx wrangler secret put ORIGIN
bunx wrangler d1 migrations apply DB --remote
bun run build
bunx wrangler deploy
```

Set `ORIGIN` to the final HTTPS origin, without a trailing path. Keep `.env`, `.wrangler/`, and all credentials out of source control. See [local development](dev/LOCAL.md), [remote deployment](dev/REMOTE.md), and the approved [product plan](PLAN_v2.md).
