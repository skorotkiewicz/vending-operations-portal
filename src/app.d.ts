import type { User, Session } from 'better-auth';
import { createAuth } from '$lib/server/auth';
import type { D1Database } from '@cloudflare/workers-types';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			auth: ReturnType<typeof createAuth>;
		}

		interface Platform {
			env: {
				DB: D1Database;
			};
		}
	}
}

export {};
