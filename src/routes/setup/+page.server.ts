import { sql } from 'drizzle-orm';
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { account, appSetting, auditEvent, user } from '$lib/server/db/schema';
import { cleanText, dbFor } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

async function userCount(event: RequestEvent) {
	const db = dbFor(event);
	const [result] = await db.select({ count: sql<number>`count(*)` }).from(user);
	return Number(result?.count ?? 0);
}

export const load: PageServerLoad = async (event) => {
	if ((await userCount(event)) > 0) redirect(303, event.locals.user ? '/' : '/login');
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		if ((await userCount(event)) > 0) {
			return fail(409, { message: 'Setup is already complete.', name: '', email: '' });
		}

		const formData = await event.request.formData();
		const name = cleanText(formData.get('name'), 80);
		const email = cleanText(formData.get('email'), 160).toLowerCase();
		const password = formData.get('password')?.toString() ?? '';

		if (name.length < 2) return fail(400, { message: 'Enter your full name.', name, email });
		if (!/^\S+@\S+\.\S+$/.test(email)) {
			return fail(400, { message: 'Enter a valid email address.', name, email });
		}
		if (password.length < 8) {
			return fail(400, { message: 'Use a password with at least 8 characters.', name, email });
		}
		if (password.length > 128) {
			return fail(400, { message: 'Password cannot exceed 128 characters.', name, email });
		}

		const db = dbFor(event);
		const userId = crypto.randomUUID();
		const now = new Date();
		try {
			const passwordHash = await hashPassword(password);
			await db.batch([
				db.insert(user).values({
					id: userId,
					name,
					email,
					emailVerified: false,
					role: 'admin',
					banned: false,
					createdAt: now,
					updatedAt: now
				}),
				// The fixed initial credential ID doubles as a database-level setup lock:
				// only one of two concurrent anonymous setup batches can commit.
				db.insert(account).values({
					id: 'initial-employee-credential',
					accountId: userId,
					providerId: 'credential',
					userId,
					password: passwordHash,
					createdAt: now,
					updatedAt: now
				}),
				db.insert(appSetting).values({ id: 'main' }).onConflictDoNothing(),
				db.insert(auditEvent).values({
					id: crypto.randomUUID(),
					occurredAt: now,
					actorUserId: userId,
					actorNameSnapshot: name,
					actorEmailSnapshot: email,
					action: 'complete_setup',
					entityType: 'employee',
					entityId: userId,
					summary: `${name} initialized the vending operations portal`,
					afterJson: JSON.stringify({ name, email })
				})
			]);
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(detail.includes('UNIQUE') ? 409 : 500, {
				message: detail.includes('UNIQUE')
					? 'Setup was completed by another request. Continue to sign in.'
					: 'Setup failed without creating an account. Please try again.',
				name,
				email
			});
		}

		try {
			await event.locals.auth.api.signInEmail({ body: { email, password } });
		} catch {
			redirect(303, '/login?setup=complete');
		}

		redirect(303, '/');
	}
};
