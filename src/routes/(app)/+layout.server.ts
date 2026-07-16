import { sql } from 'drizzle-orm';
import { redirect } from '@sveltejs/kit';
import { appSetting, user } from '$lib/server/db/schema';
import { dbFor } from '$lib/server/request';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const db = dbFor(event);
	const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(user);

	if (Number(countResult?.count ?? 0) === 0) redirect(303, '/setup');
	if (!event.locals.user) redirect(303, '/login');

	const [settings] = await db.select().from(appSetting).limit(1);
	const timezone = settings?.timezone ?? 'Europe/Berlin';

	return {
		user: {
			id: event.locals.user.id,
			name: event.locals.user.name,
			email: event.locals.user.email
		},
		settings: settings ?? {
			id: 'main',
			businessName: 'Vending Operations',
			currencyCode: 'EUR',
			timezone,
			createdAt: new Date(),
			updatedAt: new Date()
		},
		today: new Intl.DateTimeFormat('en-GB', {
			weekday: 'short',
			day: '2-digit',
			month: 'short',
			timeZone: timezone
		}).format(new Date())
	};
};
