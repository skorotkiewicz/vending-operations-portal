import { and, eq } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import {
	city,
	location,
	locationInventory,
	machine,
	machineSlot,
	product
} from '$lib/server/db/schema';
import { cleanText, dbFor, requireEmployee } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [cities, locations, machines, slots, inventory, products] = await Promise.all([
		db.select().from(city),
		db.select().from(location),
		db.select().from(machine),
		db.select().from(machineSlot),
		db.select().from(locationInventory),
		db.select().from(product)
	]);
	const productById = new Map(products.map((item) => [item.id, item]));

	return {
		cities: cities.filter((item) => !item.archivedAt),
		locations: locations
			.map((item) => {
				const locationMachines = machines.filter(
					(machineItem) => machineItem.locationId === item.id && !machineItem.archivedAt
				);
				const machineIds = new Set(locationMachines.map((machineItem) => machineItem.id));
				const locationSlots = slots.filter(
					(slot) => machineIds.has(slot.machineId) && !slot.archivedAt
				);
				const reserveLines = inventory.filter((stock) => stock.locationId === item.id);
				const reserveValue = reserveLines.reduce(
					(sum, stock) =>
						sum + stock.quantity * (productById.get(stock.productId)?.purchasePriceMinor ?? 0),
					0
				);

				return {
					...item,
					cityName: cities.find((cityItem) => cityItem.id === item.cityId)?.name ?? 'Unknown city',
					machineCount: locationMachines.length,
					slotCount: locationSlots.length,
					reserveUnits: reserveLines.reduce((sum, stock) => sum + stock.quantity, 0),
					reserveValue,
					lowReserveLines: reserveLines.filter((stock) => stock.quantity <= stock.refillThreshold)
						.length
				};
			})
			.sort((a, b) => a.cityName.localeCompare(b.cityName) || a.name.localeCompare(b.name))
	};
};

export const actions: Actions = {
	save: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const name = cleanText(formData.get('name'), 100);
		const addressLine = cleanText(formData.get('addressLine'), 160);
		const postalCode = cleanText(formData.get('postalCode'), 20);
		const entryInstructions = cleanText(formData.get('entryInstructions'), 600);
		const notes = cleanText(formData.get('notes'), 1000);
		let cityId = cleanText(formData.get('cityId'), 80);

		if (name.length < 2 || addressLine.length < 2 || postalCode.length < 2) {
			return fail(400, { message: 'Name, street address and postal code are required.' });
		}

		try {
			if (cityId === '__new__') {
				const cityName = cleanText(formData.get('cityName'), 100);
				const countryCode = cleanText(formData.get('countryCode'), 2).toUpperCase() || 'DE';
				if (cityName.length < 2) return fail(400, { message: 'Enter the new city name.' });

				const [existingCity] = await db
					.select()
					.from(city)
					.where(and(eq(city.name, cityName), eq(city.countryCode, countryCode)))
					.limit(1);
				if (existingCity) {
					cityId = existingCity.id;
				} else {
					cityId = crypto.randomUUID();
					await db.batch([
						db.insert(city).values({ id: cityId, name: cityName, countryCode }),
						auditInsert(db, actor, {
							action: 'create',
							entityType: 'city',
							entityId: cityId,
							summary: `Created ${cityName} city`,
							after: { name: cityName, countryCode }
						})
					]);
				}
			}

			const [selectedCity] = await db.select().from(city).where(eq(city.id, cityId)).limit(1);
			if (!selectedCity || selectedCity.archivedAt) {
				return fail(400, { message: 'Choose an active city.' });
			}

			const values = {
				cityId,
				name,
				addressLine,
				postalCode,
				entryInstructions: entryInstructions || null,
				notes: notes || null,
				updatedAt: new Date()
			};

			if (id) {
				const [before] = await db.select().from(location).where(eq(location.id, id)).limit(1);
				if (!before) return fail(404, { message: 'Location not found.' });
				await db.batch([
					db.update(location).set(values).where(eq(location.id, id)),
					auditInsert(db, actor, {
						action: 'update',
						entityType: 'location',
						entityId: id,
						summary: `Updated ${name}`,
						before,
						after: values,
						locationId: id
					})
				]);
				return { success: `${name} was updated.` };
			}

			const locationId = crypto.randomUUID();
			await db.batch([
				db.insert(location).values({ id: locationId, ...values }),
				auditInsert(db, actor, {
					action: 'create',
					entityType: 'location',
					entityId: locationId,
					summary: `Created ${name} location`,
					after: values,
					locationId
				})
			]);
			return { success: `${name} was created.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(400, {
				message: detail.includes('UNIQUE')
					? 'A location with that name already exists in this city.'
					: 'The location could not be saved.'
			});
		}
	},
	archive: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const [before] = await db.select().from(location).where(eq(location.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Location not found.' });
		const archivedAt = before.archivedAt ? null : new Date();
		if (archivedAt) {
			const [locationMachines, reserve] = await Promise.all([
				db.select().from(machine).where(eq(machine.locationId, before.id)),
				db.select().from(locationInventory).where(eq(locationInventory.locationId, before.id))
			]);
			if (locationMachines.some((item) => !item.archivedAt)) {
				return fail(409, {
					message: 'Archive or move every active machine before archiving this location.'
				});
			}
			if (reserve.some((item) => item.quantity > 0)) {
				return fail(409, {
					message: 'Correct the location reserve to zero before archiving this location.'
				});
			}
		}

		await db.batch([
			db.update(location).set({ archivedAt, updatedAt: new Date() }).where(eq(location.id, id)),
			auditInsert(db, actor, {
				action: archivedAt ? 'archive' : 'restore',
				entityType: 'location',
				entityId: id,
				summary: `${archivedAt ? 'Archived' : 'Restored'} ${before.name}`,
				before,
				after: { ...before, archivedAt },
				locationId: id
			})
		]);
		return { success: `${before.name} was ${archivedAt ? 'archived' : 'restored'}.` };
	}
};
