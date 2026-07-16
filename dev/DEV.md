# Development and release workflow

## Schema change

```sh
bun run db:generate
bunx wrangler d1 migrations apply DB --local
bun test
bun run check
```

Review generated SQL and test service/inventory rollback behavior against local D1. Migration files under `drizzle/` and `wrangler.jsonc` are version-controlled source artifacts.

## Release

```sh
bun run lint
bun run check
bun test
bun run build
bunx wrangler d1 migrations apply DB --remote
bunx wrangler deploy
```

Apply a migration remotely only after it succeeds against a disposable or backed-up environment. Production must have `BETTER_AUTH_SECRET` and `ORIGIN` configured as Worker secrets; see `dev/REMOTE.md`.
