# Hosted Cloudflare D1 deployment

The application already uses the Cloudflare adapter and reads D1 through the `DB` binding. Moving from the local emulator to hosted D1 changes configuration and deployment state, not application code.

1. Authenticate and create the database:

   ```sh
   bunx wrangler login
   bunx wrangler d1 create vending-operations
   ```

2. Add the returned values to the existing entry in `wrangler.jsonc`:

   ```jsonc
   "d1_databases": [
     {
       "binding": "DB",
       "database_name": "vending-operations",
       "database_id": "RETURNED-DATABASE-ID",
       "migrations_dir": "./drizzle",
       "remote": false
     }
   ]
   ```

   `remote: false` keeps `bun run dev` on the isolated local emulator. Explicit `--remote` commands and deployed Workers use the hosted database ID.

3. Configure production Better Auth values. Use the final HTTPS site origin for `ORIGIN` and a new high-entropy secret; do not reuse the development secret.

   ```sh
   bunx wrangler secret put BETTER_AUTH_SECRET
   bunx wrangler secret put ORIGIN
   ```

4. Apply migrations, verify, and deploy:

   ```sh
   bunx wrangler d1 migrations apply DB --remote
   bun run lint
   bun run check
   bun test
   bun run build
   bunx wrangler deploy
   ```

5. Open the deployed URL and complete the one-time first-employee setup. Do not apply the optional demo seed to a production database.

For later releases, generate and test each migration locally first, back up hosted D1 as appropriate, then apply that same migration with `--remote` before deploying compatible code.
