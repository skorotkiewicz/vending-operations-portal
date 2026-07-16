import { eq } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import {
	city,
	location,
	machine,
	machineIssue,
	machineSlot,
	serviceVisit
} from '$lib/server/db/schema';
import { cleanText, dbFor, requireEmployee } from '$lib/server/request';
import type { MachineCondition } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const conditions = new Set<MachineCondition>([
	'operational',
	'service_required',
	'out_of_order',
	'retired'
]);

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [cities, locations, machines, slots, issues, visits] = await Promise.all([
		db.select().from(city),
		db.select().from(location),
		db.select().from(machine),
		db.select().from(machineSlot),
		db.select().from(machineIssue),
		db.select().from(serviceVisit)
	]);
	const cityById = new Map(cities.map((item) => [item.id, item]));
	const locationById = new Map(locations.map((item) => [item.id, item]));

	return {
		locations: locations
			.filter((item) => !item.archivedAt)
			.map((item) => ({
				...item,
				cityName: cityById.get(item.cityId)?.name ?? 'Unknown city'
			}))
			.sort((a, b) => a.cityName.localeCompare(b.cityName) || a.name.localeCompare(b.name)),
		machines: machines
			.map((item) => {
				const assignedSlots = slots.filter(
					(slot) => slot.machineId === item.id && !slot.archivedAt
				);
				const current = assignedSlots.reduce((sum, slot) => sum + slot.lastVerifiedQuantity, 0);
				const target = assignedSlots.reduce((sum, slot) => sum + slot.targetQuantity, 0);
				const machineLocation = locationById.get(item.locationId);
				const refillVisit = visits.find(
					(visit) =>
						visit.machineId === item.id &&
						visit.completedAt &&
						item.lastRefilledAt &&
						Math.abs(visit.completedAt.getTime() - item.lastRefilledAt.getTime()) < 1_000
				);
				return {
					...item,
					locationName: machineLocation?.name ?? 'Unknown location',
					cityName: machineLocation
						? (cityById.get(machineLocation.cityId)?.name ?? 'Unknown city')
						: 'Unknown city',
					lastRefilledBy: refillVisit?.performerNameSnapshot ?? null,
					current,
					target,
					fillPercent: target ? Math.min(100, Math.round((current / target) * 100)) : 0,
					slotCount: assignedSlots.length,
					lowSlotCount: assignedSlots.filter(
						(slot) => slot.lastVerifiedQuantity <= slot.refillThreshold
					).length,
					openIssueCount: issues.filter(
						(issue) => issue.machineId === item.id && issue.state === 'open'
					).length
				};
			})
			.sort((a, b) => a.assetCode.localeCompare(b.assetCode))
	};
};

export const actions: Actions = {
	save: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const locationId = cleanText(formData.get('locationId'), 80);
		const assetCode = cleanText(formData.get('assetCode'), 60).toUpperCase();
		const name = cleanText(formData.get('name'), 100);
		const manufacturer = cleanText(formData.get('manufacturer'), 100);
		const model = cleanText(formData.get('model'), 100);
		const positionNotes = cleanText(formData.get('positionNotes'), 500);
		const condition = cleanText(formData.get('condition'), 40) as MachineCondition;

		if (!locationId || assetCode.length < 2 || name.length < 2) {
			return fail(400, { message: 'Location, asset code and machine name are required.' });
		}
		if (!conditions.has(condition)) return fail(400, { message: 'Choose a valid condition.' });
		const [machineLocation] = await db
			.select()
			.from(location)
			.where(eq(location.id, locationId))
			.limit(1);
		if (!machineLocation || machineLocation.archivedAt) {
			return fail(400, { message: 'Choose an active location.' });
		}

		const values = {
			locationId,
			assetCode,
			name,
			manufacturer: manufacturer || null,
			model: model || null,
			positionNotes: positionNotes || null,
			condition,
			updatedAt: new Date()
		};

		try {
			if (id) {
				const [before] = await db.select().from(machine).where(eq(machine.id, id)).limit(1);
				if (!before) return fail(404, { message: 'Machine not found.' });
				await db.batch([
					db.update(machine).set(values).where(eq(machine.id, id)),
					auditInsert(db, actor, {
						action: 'update',
						entityType: 'machine',
						entityId: id,
						summary: `Updated ${name}`,
						before,
						after: values,
						locationId,
						machineId: id
					})
				]);
				return { success: `${name} was updated.` };
			}

			const machineId = crypto.randomUUID();
			await db.batch([
				db.insert(machine).values({ id: machineId, ...values }),
				auditInsert(db, actor, {
					action: 'create',
					entityType: 'machine',
					entityId: machineId,
					summary: `Added ${name} machine`,
					after: values,
					locationId,
					machineId
				})
			]);
			return { success: `${name} was created. Configure its slots next.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(400, {
				message: detail.includes('UNIQUE')
					? 'That asset code is already assigned to another machine.'
					: 'The machine could not be saved.'
			});
		}
	},
	archive: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const [before] = await db.select().from(machine).where(eq(machine.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Machine not found.' });
		const archivedAt = before.archivedAt ? null : new Date();
		const condition: MachineCondition = archivedAt ? 'retired' : 'operational';
		if (archivedAt) {
			const assignedSlots = await db
				.select()
				.from(machineSlot)
				.where(eq(machineSlot.machineId, before.id));
			if (assignedSlots.some((slot) => !slot.archivedAt && slot.lastVerifiedQuantity > 0)) {
				return fail(409, {
					message:
						'Count and remove all verified machine stock in a service visit before archiving this machine.'
				});
			}
		}

		await db.batch([
			db
				.update(machine)
				.set({ archivedAt, condition, updatedAt: new Date() })
				.where(eq(machine.id, id)),
			auditInsert(db, actor, {
				action: archivedAt ? 'archive' : 'restore',
				entityType: 'machine',
				entityId: id,
				summary: `${archivedAt ? 'Archived' : 'Restored'} ${before.name}`,
				before,
				after: { ...before, archivedAt, condition },
				locationId: before.locationId,
				machineId: id
			})
		]);
		return { success: `${before.name} was ${archivedAt ? 'archived' : 'restored'}.` };
	}
};
