# Local D1 development (no login)

The checked-in `wrangler.jsonc` intentionally defines a local `DB` binding without a hosted database ID:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "migrations_dir": "./drizzle",
    "remote": false
  }
]
```

Create `.env` from `.env.example`, then set:

```dotenv
ORIGIN="http://localhost:5173"
BETTER_AUTH_SECRET="replace-with-at-least-32-random-characters"
```

Initialize and run:

```sh
bun install
bunx wrangler d1 migrations apply DB --local
bun run db:seed # optional
bun run dev
```

Inspect the emulator database:

```sh
bunx wrangler d1 execute DB --local --command "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name;"
```

Data persists under `.wrangler/state`. Resetting that directory resets only local emulator state. Keep `--local` on database commands; do not use `wrangler login`, `d1 create`, `--remote`, or `deploy` for this workflow.

`drizzle.config.ts` generates SQLite migrations locally and does not require Cloudflare credentials. Prefer migrations over `db:push` so local and hosted D1 receive exactly the same versioned SQL.
