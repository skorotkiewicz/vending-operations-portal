import { eq } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import { appSetting } from '$lib/server/db/schema';
import { cleanText, dbFor, requireEmployee } from '$lib/server/request';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const businessName = cleanText(formData.get('businessName'), 100);
		const currencyCode = cleanText(formData.get('currencyCode'), 3).toUpperCase();
		const timezone = cleanText(formData.get('timezone'), 100);
		if (businessName.length < 2) return fail(400, { message: 'Enter the business name.' });
		if (!/^[A-Z]{3}$/.test(currencyCode)) {
			return fail(400, { message: 'Currency must be a three-letter ISO code such as EUR.' });
		}
		try {
			new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
		} catch {
			return fail(400, { message: 'Enter a valid IANA timezone such as Europe/Berlin.' });
		}

		const [before] = await db.select().from(appSetting).where(eq(appSetting.id, 'main')).limit(1);
		const now = new Date();
		const values = { businessName, currencyCode, timezone, updatedAt: now };
		const mutation = before
			? db.update(appSetting).set(values).where(eq(appSetting.id, 'main'))
			: db.insert(appSetting).values({ id: 'main', ...values });
		await db.batch([
			mutation,
			auditInsert(db, actor, {
				action: 'update',
				entityType: 'app_setting',
				entityId: 'main',
				summary: `Updated business settings for ${businessName}`,
				before,
				after: values
			})
		]);
		return { success: 'Business settings were saved.' };
	}
};
