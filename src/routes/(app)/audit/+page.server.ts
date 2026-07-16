import { desc } from 'drizzle-orm';
import { auditEvent, city, location, machine, user } from '$lib/server/db/schema';
import { dbFor } from '$lib/server/request';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [events, employees, locations, machines, cities] = await Promise.all([
		db.select().from(auditEvent).orderBy(desc(auditEvent.occurredAt)),
		db.select().from(user),
		db.select().from(location),
		db.select().from(machine),
		db.select().from(city)
	]);
	const cityById = new Map(cities.map((item) => [item.id, item]));
	return {
		events,
		employees: employees.map((item) => ({ id: item.id, name: item.name, email: item.email })),
		locations: locations.map((item) => ({
			id: item.id,
			name: item.name,
			cityName: cityById.get(item.cityId)?.name ?? 'Unknown city'
		})),
		machines: machines.map((item) => ({
			id: item.id,
			name: item.name,
			assetCode: item.assetCode,
			locationId: item.locationId
		})),
		initialMachine: event.url.searchParams.get('machine') ?? 'all'
	};
};
