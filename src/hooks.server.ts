import type { Handle } from '@sveltejs/kit';
import { building } from '$app/environment';
import { createAuth } from '$lib/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';

const handleBetterAuth: Handle = async ({ event, resolve }) => {
	if (!event.platform?.env?.DB) {
		throw new Error('D1 binding "DB" not found - are you running with the Cloudflare adapter?');
	}

	event.locals.auth = createAuth(event.platform.env.DB);

	// This portal uses only server-side Better Auth calls from its own SvelteKit
	// login/logout and audited employee actions. No raw Better Auth HTTP endpoint
	// is needed, so keep the entire API surface private to prevent bypasses.
	if (event.url.pathname.startsWith('/api/auth/')) {
		return new Response('Authentication endpoint not found.', { status: 404 });
	}

	const { auth } = event.locals;
	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = handleBetterAuth;
