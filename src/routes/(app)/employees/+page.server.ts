import { and, desc, eq, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { auditInsert } from '$lib/server/audit';
import { account, auditEvent, serviceVisit, session, user } from '$lib/server/db/schema';
import { cleanText, dbFor, requireEmployee } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [employees, sessions, visits, activity] = await Promise.all([
		db.select().from(user).orderBy(user.name),
		db.select().from(session),
		db.select().from(serviceVisit).orderBy(desc(serviceVisit.completedAt)),
		db.select().from(auditEvent).orderBy(desc(auditEvent.occurredAt))
	]);

	return {
		employees: employees.map((employee) => {
			const employeeSessions = sessions.filter((item) => item.userId === employee.id);
			const employeeVisits = visits.filter((item) => item.performedByUserId === employee.id);
			const employeeActivity = activity.filter((item) => item.actorUserId === employee.id);
			const dates = [
				...employeeSessions.map((item) => item.updatedAt.getTime()),
				...employeeVisits.map((item) => item.completedAt?.getTime() ?? 0),
				...employeeActivity.map((item) => item.occurredAt.getTime())
			].filter(Boolean);
			return {
				...employee,
				visitCount: employeeVisits.length,
				actionCount: employeeActivity.length,
				lastActivityAt: dates.length ? new Date(Math.max(...dates)) : null,
				lastVisitAt: employeeVisits[0]?.completedAt ?? null
			};
		})
	};
};

export const actions: Actions = {
	create: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const name = cleanText(formData.get('name'), 100);
		const email = cleanText(formData.get('email'), 160).toLowerCase();
		const password = formData.get('password')?.toString() ?? '';
		if (name.length < 2) return fail(400, { message: 'Enter the employee’s full name.' });
		if (!/^\S+@\S+\.\S+$/.test(email)) {
			return fail(400, { message: 'Enter a valid employee email address.' });
		}
		if (password.length < 8) {
			return fail(400, { message: 'The temporary password must contain at least 8 characters.' });
		}
		if (password.length > 128) {
			return fail(400, { message: 'The temporary password cannot exceed 128 characters.' });
		}
		try {
			const now = new Date();
			const userId = crypto.randomUUID();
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
				db.insert(account).values({
					id: crypto.randomUUID(),
					accountId: userId,
					providerId: 'credential',
					userId,
					password: passwordHash,
					createdAt: now,
					updatedAt: now
				}),
				auditInsert(db, actor, {
					action: 'create',
					entityType: 'employee',
					entityId: userId,
					summary: `Created employee account for ${name}`,
					after: { name, email, active: true, access: 'full' }
				})
			]);
			return { success: `${name} can now sign in with the temporary password.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			if (detail.includes('UNIQUE')) {
				return fail(400, { message: 'An account already uses that email address.' });
			}
			return fail(500, { message: 'The employee account could not be created.' });
		}
	},
	toggle: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const userId = cleanText(formData.get('userId'), 100);
		const reason = cleanText(formData.get('reason'), 300) || 'Account disabled by a team member';
		const [before] = await db.select().from(user).where(eq(user.id, userId)).limit(1);
		if (!before) return fail(404, { message: 'Employee account not found.' });

		if (!before.banned) {
			if (before.id === actor.id) {
				return fail(400, { message: 'You cannot disable the account you are currently using.' });
			}
			const allEmployees = await db.select({ id: user.id, banned: user.banned }).from(user);
			const activeCount = allEmployees.filter((item) => !item.banned).length;
			if (activeCount <= 1) {
				return fail(409, { message: 'The final active employee account cannot be disabled.' });
			}
		}

		const now = new Date();
		// Keeping the target email succeeds only when its state is still current and,
		// for a disable, another active account remains. Otherwise the expression
		// collides with the actor's unique email and rolls the entire D1 batch back.
		const guardedEmail = before.banned
			? sql<string>`case when coalesce(${user.banned}, 0) = 1 then ${before.email} else ${actor.email} end`
			: sql<string>`case when
				coalesce(${user.banned}, 0) = 0
				and (select count(*) from ${user} where coalesce(${user.banned}, 0) = 0) > 1
			then ${before.email} else ${actor.email} end`;
		const statusUpdate = db
			.update(user)
			.set({
				email: guardedEmail,
				banned: !before.banned,
				banReason: before.banned ? null : reason,
				banExpires: null,
				updatedAt: now
			})
			.where(eq(user.id, before.id));
		const audit = auditInsert(db, actor, {
			action: before.banned ? 'enable' : 'disable',
			entityType: 'employee',
			entityId: before.id,
			summary: `${before.banned ? 'Enabled' : 'Disabled'} ${before.name}’s account`,
			before: { name: before.name, email: before.email, banned: before.banned },
			after: { name: before.name, email: before.email, banned: !before.banned },
			metadata: before.banned ? undefined : { reason }
		});
		try {
			if (before.banned) {
				await db.batch([statusUpdate, audit]);
			} else {
				await db.batch([
					statusUpdate,
					db.delete(session).where(eq(session.userId, before.id)),
					audit
				]);
			}
			return { success: `${before.name} was ${before.banned ? 'enabled' : 'disabled'}.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(detail.includes('UNIQUE') ? 409 : 500, {
				message: detail.includes('UNIQUE')
					? 'Account state changed, or this would disable the final active employee. Reload and try again.'
					: 'The account status could not be changed.'
			});
		}
	},
	setPassword: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const userId = cleanText(formData.get('userId'), 100);
		const newPassword = formData.get('newPassword')?.toString() ?? '';
		if (newPassword.length < 8) {
			return fail(400, { message: 'The temporary password must contain at least 8 characters.' });
		}
		if (newPassword.length > 128) {
			return fail(400, { message: 'The temporary password cannot exceed 128 characters.' });
		}
		const [target] = await db.select().from(user).where(eq(user.id, userId)).limit(1);
		if (!target) return fail(404, { message: 'Employee account not found.' });
		const [credential] = await db
			.select()
			.from(account)
			.where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
			.limit(1);
		if (!credential) return fail(409, { message: 'This employee has no password credential.' });
		try {
			const passwordHash = await hashPassword(newPassword);
			await db.batch([
				db
					.update(account)
					.set({ password: passwordHash, updatedAt: new Date() })
					.where(eq(account.id, credential.id)),
				db.delete(session).where(eq(session.userId, target.id)),
				auditInsert(db, actor, {
					action: 'set_temporary_password',
					entityType: 'employee',
					entityId: target.id,
					summary: `Set a temporary password for ${target.name}`,
					metadata: { passwordValueRecorded: false, sessionsRevoked: true }
				})
			]);
			return { success: `Temporary password set for ${target.name}.` };
		} catch {
			return fail(500, { message: 'The password could not be changed.' });
		}
	}
};
