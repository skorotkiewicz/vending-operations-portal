import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	await event.locals.auth.api.signOut({ headers: event.request.headers });
	redirect(303, '/login');
};
