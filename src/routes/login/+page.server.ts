import { sql } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { user } from '$lib/server/db/schema';
import { cleanText, dbFor } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (event.locals.user) redirect(303, '/');
	const db = dbFor(event);
	const [result] = await db.select({ count: sql<number>`count(*)` }).from(user);
	if (Number(result?.count ?? 0) === 0) redirect(303, '/setup');
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const email = cleanText(formData.get('email'), 160).toLowerCase();
		const password = formData.get('password')?.toString() ?? '';

		try {
			await event.locals.auth.api.signInEmail({ body: { email, password } });
		} catch (cause) {
			if (cause instanceof APIError) {
				return fail(400, { message: 'Email or password is incorrect.', email });
			}
			return fail(500, { message: 'Sign in failed unexpectedly.', email });
		}

		redirect(303, '/');
	}
};
