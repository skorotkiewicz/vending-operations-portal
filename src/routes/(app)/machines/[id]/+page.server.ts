import { desc, eq } from 'drizzle-orm';
import { error, fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import {
	auditEvent,
	city,
	location,
	locationInventory,
	machine,
	machineIssue,
	machineSlot,
	product,
	serviceVisit,
	serviceVisitLine,
	user
} from '$lib/server/db/schema';
import { cleanText, dbFor, integerField, moneyField, requireEmployee } from '$lib/server/request';
import type { IssueSeverity } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const severities = new Set<IssueSeverity>(['low', 'medium', 'high', 'critical']);

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [machineRecord] = await db
		.select()
		.from(machine)
		.where(eq(machine.id, event.params.id))
		.limit(1);
	if (!machineRecord) error(404, 'Machine not found.');

	const [
		[locationRecord],
		products,
		slots,
		reserve,
		visits,
		visitLines,
		issues,
		employees,
		activity
	] = await Promise.all([
		db.select().from(location).where(eq(location.id, machineRecord.locationId)).limit(1),
		db.select().from(product),
		db.select().from(machineSlot).where(eq(machineSlot.machineId, machineRecord.id)),
		db
			.select()
			.from(locationInventory)
			.where(eq(locationInventory.locationId, machineRecord.locationId)),
		db
			.select()
			.from(serviceVisit)
			.where(eq(serviceVisit.machineId, machineRecord.id))
			.orderBy(desc(serviceVisit.completedAt)),
		db.select().from(serviceVisitLine),
		db
			.select()
			.from(machineIssue)
			.where(eq(machineIssue.machineId, machineRecord.id))
			.orderBy(desc(machineIssue.reportedAt)),
		db.select().from(user),
		db
			.select()
			.from(auditEvent)
			.where(eq(auditEvent.machineId, machineRecord.id))
			.orderBy(desc(auditEvent.occurredAt))
			.limit(8)
	]);
	if (!locationRecord) error(500, 'Machine location not found.');
	const [cityRecord] = await db
		.select()
		.from(city)
		.where(eq(city.id, locationRecord.cityId))
		.limit(1);
	const productById = new Map(products.map((item) => [item.id, item]));
	const reserveByProduct = new Map(reserve.map((item) => [item.productId, item]));
	const employeeById = new Map(employees.map((item) => [item.id, item]));
	const visitIds = new Set(visits.map((item) => item.id));
	const relevantLines = visitLines.filter((item) => visitIds.has(item.serviceVisitId));

	const slotRows = slots
		.map((slot) => {
			const slotProduct = productById.get(slot.productId);
			const reserveLine = reserveByProduct.get(slot.productId);
			const salePriceMinor = slot.salePriceOverrideMinor ?? slotProduct?.defaultSalePriceMinor ?? 0;
			return {
				...slot,
				productName: slotProduct?.name ?? 'Unknown product',
				sku: slotProduct?.sku ?? '—',
				purchasePriceMinor: slotProduct?.purchasePriceMinor ?? 0,
				salePriceMinor,
				marginMinor: salePriceMinor - (slotProduct?.purchasePriceMinor ?? 0),
				reserveQuantity: reserveLine?.quantity ?? 0,
				verifiedBy: slot.lastVerifiedByUserId
					? (employeeById.get(slot.lastVerifiedByUserId)?.name ?? 'Former employee')
					: null,
				isLow: slot.lastVerifiedQuantity <= slot.refillThreshold
			};
		})
		.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
	const current = slotRows
		.filter((item) => !item.archivedAt)
		.reduce((sum, item) => sum + item.lastVerifiedQuantity, 0);
	const target = slotRows
		.filter((item) => !item.archivedAt)
		.reduce((sum, item) => sum + item.targetQuantity, 0);
	const lastVerifiedSlot = slotRows
		.filter((item) => !item.archivedAt && item.lastVerifiedAt)
		.sort((a, b) => (b.lastVerifiedAt?.getTime() ?? 0) - (a.lastVerifiedAt?.getTime() ?? 0))[0];
	const visitRows = visits.map((visit) => {
		const lines = relevantLines.filter((line) => line.serviceVisitId === visit.id);
		return {
			...visit,
			lineCount: lines.length,
			refilled: lines.reduce((sum, line) => sum + line.refillQuantity, 0),
			dispensed: lines.reduce((sum, line) => sum + line.inferredDispensedQuantity, 0),
			estimatedRevenueMinor: lines.reduce((sum, line) => sum + line.estimatedRevenueMinor, 0),
			estimatedProfitMinor: lines.reduce((sum, line) => sum + line.estimatedGrossProfitMinor, 0)
		};
	});
	const lastInspectionVisit = visitRows.find(
		(visit) =>
			visit.completedAt &&
			machineRecord.lastInspectedAt &&
			Math.abs(visit.completedAt.getTime() - machineRecord.lastInspectedAt.getTime()) < 1_000
	);
	const lastRefillVisit = visitRows.find(
		(visit) =>
			visit.refilled > 0 &&
			visit.completedAt &&
			machineRecord.lastRefilledAt &&
			Math.abs(visit.completedAt.getTime() - machineRecord.lastRefilledAt.getTime()) < 1_000
	);
	const completedVisitId = event.url.searchParams.get('visit');

	return {
		machine: {
			...machineRecord,
			locationName: locationRecord.name,
			cityName: cityRecord?.name ?? 'Unknown city',
			address: `${locationRecord.addressLine}, ${locationRecord.postalCode} ${cityRecord?.name ?? ''}`,
			current,
			target,
			fillPercent: target ? Math.min(100, Math.round((current / target) * 100)) : 0,
			lastVerifiedAt: lastVerifiedSlot?.lastVerifiedAt ?? null,
			lastVerifiedBy: lastVerifiedSlot?.verifiedBy ?? null,
			lastInspectedBy: lastInspectionVisit?.performerNameSnapshot ?? null,
			lastRefilledBy: lastRefillVisit?.performerNameSnapshot ?? null
		},
		products: products.filter((item) => !item.archivedAt),
		slots: slotRows,
		issues,
		visits: visitRows,
		completedVisit: completedVisitId
			? (visitRows.find((visit) => visit.id === completedVisitId) ?? null)
			: null,
		activity
	};
};

export const actions: Actions = {
	saveSlot: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const productId = cleanText(formData.get('productId'), 80);
		const code = cleanText(formData.get('code'), 30).toUpperCase();
		let capacity: number;
		let targetQuantity: number;
		let refillThreshold: number;
		let salePriceOverrideMinor: number | null = null;
		try {
			capacity = integerField(formData.get('capacity'), 'Capacity', { min: 1, max: 1000 });
			targetQuantity = integerField(formData.get('targetQuantity'), 'Target quantity', {
				min: 0,
				max: capacity
			});
			refillThreshold = integerField(formData.get('refillThreshold'), 'Refill threshold', {
				min: 0,
				max: capacity
			});
			if (cleanText(formData.get('salePriceOverride'), 20)) {
				salePriceOverrideMinor = moneyField(
					formData.get('salePriceOverride'),
					'Selling-price override'
				);
			}
		} catch (cause) {
			return fail(400, {
				message: cause instanceof Error ? cause.message : 'Invalid slot values.'
			});
		}
		if (!code || !productId) return fail(400, { message: 'Slot code and product are required.' });

		const [[machineRecord], [slotProduct]] = await Promise.all([
			db.select().from(machine).where(eq(machine.id, event.params.id)).limit(1),
			db.select().from(product).where(eq(product.id, productId)).limit(1)
		]);
		if (!machineRecord) return fail(404, { message: 'Machine not found.' });
		if (machineRecord.archivedAt) {
			return fail(409, { message: 'Archived machines cannot be reconfigured.' });
		}
		if (!slotProduct || slotProduct.archivedAt) {
			return fail(400, { message: 'Choose an active product.' });
		}
		const values = {
			machineId: machineRecord.id,
			productId,
			code,
			capacity,
			targetQuantity,
			refillThreshold,
			salePriceOverrideMinor,
			updatedAt: new Date()
		};

		try {
			if (id) {
				const [before] = await db.select().from(machineSlot).where(eq(machineSlot.id, id)).limit(1);
				if (!before || before.machineId !== machineRecord.id) {
					return fail(404, { message: 'Slot not found.' });
				}
				if (before.lastVerifiedQuantity > capacity) {
					return fail(400, {
						message: `Capacity cannot be below the current verified quantity of ${before.lastVerifiedQuantity}.`
					});
				}
				if (before.productId !== productId && before.lastVerifiedQuantity > 0) {
					return fail(409, {
						message:
							'Count and remove the current stock in a service visit before changing this slot’s product.'
					});
				}
				await db.batch([
					db.update(machineSlot).set(values).where(eq(machineSlot.id, id)),
					auditInsert(db, actor, {
						action: 'update',
						entityType: 'machine_slot',
						entityId: id,
						summary: `Updated slot ${code} on ${machineRecord.name}`,
						before,
						after: values,
						locationId: machineRecord.locationId,
						machineId: machineRecord.id
					})
				]);
				return { success: `Slot ${code} was updated.` };
			}

			const slotId = crypto.randomUUID();
			await db.batch([
				db.insert(machineSlot).values({
					id: slotId,
					...values,
					lastVerifiedQuantity: 0
				}),
				auditInsert(db, actor, {
					action: 'create',
					entityType: 'machine_slot',
					entityId: slotId,
					summary: `Added slot ${code} with ${slotProduct.name} to ${machineRecord.name}`,
					after: { ...values, lastVerifiedQuantity: 0 },
					locationId: machineRecord.locationId,
					machineId: machineRecord.id
				})
			]);
			return { success: `Slot ${code} was added. Its verified count starts at zero.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(400, {
				message: detail.includes('UNIQUE')
					? 'That slot code is already used on this machine.'
					: 'The slot could not be saved.'
			});
		}
	},
	archiveSlot: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const [before] = await db.select().from(machineSlot).where(eq(machineSlot.id, id)).limit(1);
		if (!before || before.machineId !== event.params.id) {
			return fail(404, { message: 'Slot not found.' });
		}
		if (!before.archivedAt && before.lastVerifiedQuantity > 0) {
			return fail(400, {
				message:
					'Count and remove the remaining stock in a service visit before archiving this slot.'
			});
		}
		const archivedAt = before.archivedAt ? null : new Date();
		const [machineRecord] = await db
			.select()
			.from(machine)
			.where(eq(machine.id, event.params.id))
			.limit(1);
		if (!machineRecord) return fail(404, { message: 'Machine not found.' });
		if (machineRecord.archivedAt) {
			return fail(409, { message: 'Slots on an archived machine cannot be changed.' });
		}
		await db.batch([
			db
				.update(machineSlot)
				.set({ archivedAt, updatedAt: new Date() })
				.where(eq(machineSlot.id, id)),
			auditInsert(db, actor, {
				action: archivedAt ? 'archive' : 'restore',
				entityType: 'machine_slot',
				entityId: id,
				summary: `${archivedAt ? 'Archived' : 'Restored'} slot ${before.code} on ${machineRecord.name}`,
				before,
				after: { ...before, archivedAt },
				locationId: machineRecord.locationId,
				machineId: machineRecord.id
			})
		]);
		return { success: `Slot ${before.code} was ${archivedAt ? 'archived' : 'restored'}.` };
	},
	reportIssue: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const description = cleanText(formData.get('description'), 1000);
		const severity = cleanText(formData.get('severity'), 20) as IssueSeverity;
		if (description.length < 4) return fail(400, { message: 'Describe the machine issue.' });
		if (!severities.has(severity)) return fail(400, { message: 'Choose a valid severity.' });
		const [machineRecord] = await db
			.select()
			.from(machine)
			.where(eq(machine.id, event.params.id))
			.limit(1);
		if (!machineRecord) return fail(404, { message: 'Machine not found.' });
		if (machineRecord.archivedAt) {
			return fail(409, { message: 'Archived machines cannot receive new issue reports.' });
		}
		const issueId = crypto.randomUUID();
		const now = new Date();
		await db.batch([
			db.insert(machineIssue).values({
				id: issueId,
				machineId: machineRecord.id,
				severity,
				description,
				state: 'open',
				reportedByUserId: actor.id,
				reporterNameSnapshot: actor.name,
				reportedAt: now
			}),
			auditInsert(db, actor, {
				action: 'report_issue',
				entityType: 'machine_issue',
				entityId: issueId,
				summary: `Reported ${severity} issue on ${machineRecord.name}`,
				after: { severity, description, state: 'open' },
				locationId: machineRecord.locationId,
				machineId: machineRecord.id
			})
		]);
		return { success: 'The issue was reported and attributed to your account.' };
	},
	resolveIssue: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const resolutionNote = cleanText(formData.get('resolutionNote'), 1000);
		if (resolutionNote.length < 3) {
			return fail(400, { message: 'Add a short resolution note.' });
		}
		const [before] = await db.select().from(machineIssue).where(eq(machineIssue.id, id)).limit(1);
		if (!before || before.machineId !== event.params.id) {
			return fail(404, { message: 'Issue not found.' });
		}
		if (before.state === 'resolved')
			return fail(409, { message: 'This issue is already resolved.' });
		const [machineRecord] = await db
			.select()
			.from(machine)
			.where(eq(machine.id, event.params.id))
			.limit(1);
		if (!machineRecord) return fail(404, { message: 'Machine not found.' });
		if (machineRecord.archivedAt) {
			return fail(409, { message: 'Issues on an archived machine cannot be changed.' });
		}
		const now = new Date();
		const after = {
			state: 'resolved' as const,
			resolvedByUserId: actor.id,
			resolverNameSnapshot: actor.name,
			resolvedAt: now,
			resolutionNote
		};
		await db.batch([
			db.update(machineIssue).set(after).where(eq(machineIssue.id, id)),
			auditInsert(db, actor, {
				action: 'resolve_issue',
				entityType: 'machine_issue',
				entityId: id,
				summary: `Resolved issue on ${machineRecord.name}`,
				before,
				after: { ...before, ...after },
				locationId: machineRecord.locationId,
				machineId: machineRecord.id
			})
		]);
		return { success: 'The issue was resolved.' };
	}
};
