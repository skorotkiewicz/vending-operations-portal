import { and, eq, sql } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { error, fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { auditInsert } from '$lib/server/audit';
import { calculateServiceLine } from '$lib/domain/refill';
import {
	city,
	inventoryMovement,
	location,
	locationInventory,
	machine,
	machineIssue,
	machineSlot,
	product,
	serviceVisit,
	serviceVisitLine
} from '$lib/server/db/schema';
import { cleanText, dbFor, integerField, moneyField, requireEmployee } from '$lib/server/request';
import { signServiceSnapshot } from '$lib/server/service-snapshot';
import type { IssueSeverity, MachineCondition } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const conditions = new Set<MachineCondition>([
	'operational',
	'service_required',
	'out_of_order',
	'retired'
]);
const severities = new Set<IssueSeverity>(['low', 'medium', 'high', 'critical']);

function optionalInteger(
	value: FormDataEntryValue | null,
	label: string,
	max = 1_000_000_000
): number | null {
	if (!cleanText(value, 40)) return null;
	return integerField(value, label, { min: 0, max });
}

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [machineRecord] = await db
		.select()
		.from(machine)
		.where(eq(machine.id, event.params.id))
		.limit(1);
	if (!machineRecord) error(404, 'Machine not found.');
	if (machineRecord.archivedAt) error(409, 'Archived machines cannot be serviced.');

	const [[locationRecord], slots, products, reserve] = await Promise.all([
		db.select().from(location).where(eq(location.id, machineRecord.locationId)).limit(1),
		db.select().from(machineSlot).where(eq(machineSlot.machineId, machineRecord.id)),
		db.select().from(product),
		db
			.select()
			.from(locationInventory)
			.where(eq(locationInventory.locationId, machineRecord.locationId))
	]);
	if (!locationRecord) error(500, 'Machine location not found.');
	if (locationRecord.archivedAt) error(409, 'Machines at archived locations cannot be serviced.');
	const [cityRecord] = await db
		.select()
		.from(city)
		.where(eq(city.id, locationRecord.cityId))
		.limit(1);
	const productById = new Map(products.map((item) => [item.id, item]));
	const reserveByProduct = new Map(reserve.map((item) => [item.productId, item]));
	const archivedSlotProduct = slots
		.filter((item) => !item.archivedAt)
		.find((item) => productById.get(item.productId)?.archivedAt);
	if (archivedSlotProduct) {
		error(409, `Slot ${archivedSlotProduct.code} uses an archived product. Reassign it first.`);
	}
	const lastVerifiedAt = slots
		.filter((item) => !item.archivedAt)
		.reduce<Date | null>(
			(latest, item) =>
				item.lastVerifiedAt && (!latest || item.lastVerifiedAt > latest)
					? item.lastVerifiedAt
					: latest,
			null
		);

	return {
		machine: {
			...machineRecord,
			lastVerifiedAt,
			locationName: locationRecord.name,
			cityName: cityRecord?.name ?? 'Unknown city',
			address: `${locationRecord.addressLine}, ${locationRecord.postalCode} ${cityRecord?.name ?? ''}`
		},
		slots: slots
			.filter((item) => !item.archivedAt)
			.map((slot) => {
				const slotProduct = productById.get(slot.productId);
				const suggestedRefill = Math.max(0, slot.targetQuantity - slot.lastVerifiedQuantity);
				return {
					...slot,
					productName: slotProduct?.name ?? 'Unknown product',
					sku: slotProduct?.sku ?? '—',
					purchasePriceMinor: slotProduct?.purchasePriceMinor ?? 0,
					salePriceMinor: slot.salePriceOverrideMinor ?? slotProduct?.defaultSalePriceMinor ?? 0,
					reserveQuantity: reserveByProduct.get(slot.productId)?.quantity ?? 0,
					suggestedRefill
				};
			})
			.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
		idempotencyKey: crypto.randomUUID(),
		snapshotToken: await signServiceSnapshot(
			{ machine: machineRecord, location: locationRecord, slots, products, reserve },
			env.BETTER_AUTH_SECRET
		)
	};
};

export const actions: Actions = {
	default: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const idempotencyKey = cleanText(formData.get('idempotencyKey'), 120);
		const submittedSnapshotToken = cleanText(formData.get('snapshotToken'), 128);
		if (idempotencyKey.length < 16) {
			return fail(400, { message: 'This service form expired. Reload it and try again.' });
		}
		const [duplicate] = await db
			.select({ id: serviceVisit.id })
			.from(serviceVisit)
			.where(eq(serviceVisit.idempotencyKey, idempotencyKey))
			.limit(1);
		if (duplicate) redirect(303, `/machines/${event.params.id}?visit=${duplicate.id}`);

		const [machineRecord] = await db
			.select()
			.from(machine)
			.where(eq(machine.id, event.params.id))
			.limit(1);
		if (!machineRecord) return fail(404, { message: 'Machine not found.' });
		if (machineRecord.archivedAt)
			return fail(409, { message: 'Archived machines cannot be serviced.' });

		const [[locationRecord], slots, products, reserve] = await Promise.all([
			db.select().from(location).where(eq(location.id, machineRecord.locationId)).limit(1),
			db.select().from(machineSlot).where(eq(machineSlot.machineId, machineRecord.id)),
			db.select().from(product),
			db
				.select()
				.from(locationInventory)
				.where(eq(locationInventory.locationId, machineRecord.locationId))
		]);
		if (!locationRecord || locationRecord.archivedAt) {
			return fail(409, { message: 'This machine’s location is no longer active.' });
		}
		const currentSnapshotToken = await signServiceSnapshot(
			{ machine: machineRecord, location: locationRecord, slots, products, reserve },
			env.BETTER_AUTH_SECRET
		);
		if (!submittedSnapshotToken || submittedSnapshotToken !== currentSnapshotToken) {
			return fail(409, {
				message:
					'This machine, its products, or its reserve changed while the form was open. Reload and count again.'
			});
		}
		const activeSlots = slots.filter((item) => !item.archivedAt);
		if (!activeSlots.length) return fail(400, { message: 'Configure at least one slot first.' });
		const productById = new Map(products.map((item) => [item.id, item]));
		const reserveByProduct = new Map(reserve.map((item) => [item.productId, item]));

		const conditionAfter = cleanText(formData.get('conditionAfter'), 40) as MachineCondition;
		if (!conditions.has(conditionAfter)) {
			return fail(400, { message: 'Choose the observed machine condition.' });
		}
		let cashCollectedMinor: number | null = null;
		let counterReadingBefore: number | null;
		let counterReadingAfter: number | null;
		try {
			if (cleanText(formData.get('cashCollected'), 30)) {
				cashCollectedMinor = moneyField(formData.get('cashCollected'), 'Cash collected');
			}
			counterReadingBefore = optionalInteger(
				formData.get('counterReadingBefore'),
				'Counter reading before'
			);
			counterReadingAfter = optionalInteger(
				formData.get('counterReadingAfter'),
				'Counter reading after'
			);
		} catch (cause) {
			return fail(400, {
				message: cause instanceof Error ? cause.message : 'Cash or counter reading is invalid.'
			});
		}

		const lineResults: Array<{
			slot: (typeof activeSlots)[number];
			product: (typeof products)[number];
			sellableRemainingQuantity: number;
			removedQuantity: number;
			refillQuantity: number;
			result: ReturnType<typeof calculateServiceLine>;
		}> = [];
		try {
			for (const slot of activeSlots) {
				const slotProduct = productById.get(slot.productId);
				if (!slotProduct) throw new RangeError(`Product for slot ${slot.code} is missing.`);
				if (slotProduct.archivedAt) {
					throw new RangeError(`Product in slot ${slot.code} is archived. Reassign it first.`);
				}
				const sellableRemainingQuantity = integerField(
					formData.get(`remaining:${slot.id}`),
					`Remaining count for slot ${slot.code}`,
					{ min: 0, max: slot.capacity }
				);
				const removedQuantity = integerField(
					formData.get(`removed:${slot.id}`),
					`Removed count for slot ${slot.code}`,
					{ min: 0, max: slot.capacity }
				);
				const refillQuantity = integerField(
					formData.get(`refill:${slot.id}`),
					`Refill count for slot ${slot.code}`,
					{ min: 0, max: slot.capacity }
				);
				if (sellableRemainingQuantity + removedQuantity > slot.capacity) {
					throw new RangeError(
						`Remaining and removed units for slot ${slot.code} exceed its physical capacity.`
					);
				}
				const result = calculateServiceLine({
					previousVerifiedQuantity: slot.lastVerifiedQuantity,
					sellableRemainingQuantity,
					removedQuantity,
					refillQuantity,
					capacity: slot.capacity,
					purchasePriceMinor: slotProduct.purchasePriceMinor,
					salePriceMinor: slot.salePriceOverrideMinor ?? slotProduct.defaultSalePriceMinor
				});
				lineResults.push({
					slot,
					product: slotProduct,
					sellableRemainingQuantity,
					removedQuantity,
					refillQuantity,
					result
				});
			}
		} catch (cause) {
			return fail(400, {
				message: cause instanceof Error ? cause.message : 'One or more slot counts are invalid.'
			});
		}

		const correctionLines = lineResults.filter((line) => line.result.requiresCountCorrection);
		if (correctionLines.length && formData.get('confirmCorrections') !== 'yes') {
			return fail(400, {
				message: `The physical count is higher than expected in ${correctionLines.map((line) => line.slot.code).join(', ')}. Confirm the audited count correction to continue.`
			});
		}
		const refillsByProduct = new Map<string, number>();
		for (const line of lineResults) {
			refillsByProduct.set(
				line.product.id,
				(refillsByProduct.get(line.product.id) ?? 0) + line.refillQuantity
			);
		}
		for (const [productId, requested] of refillsByProduct) {
			const available = reserveByProduct.get(productId)?.quantity ?? 0;
			if (requested > available) {
				return fail(400, {
					message: `Not enough ${productById.get(productId)?.name ?? 'reserve stock'} at this location: ${available} available, ${requested} entered.`
				});
			}
		}

		const issueDescription = cleanText(formData.get('issueDescription'), 1000);
		const issueSeverity = cleanText(formData.get('issueSeverity'), 20) as IssueSeverity;
		if (issueDescription && !severities.has(issueSeverity)) {
			return fail(400, { message: 'Choose a valid severity for the reported issue.' });
		}
		const notes = cleanText(formData.get('notes'), 1500);
		const now = new Date();
		const visitId = crypto.randomUUID();
		const statements: BatchItem<'sqlite'>[] = [
			db.insert(serviceVisit).values({
				id: visitId,
				machineId: machineRecord.id,
				performedByUserId: actor.id,
				performerNameSnapshot: actor.name,
				performerEmailSnapshot: actor.email,
				state: 'completed',
				startedAt: now,
				completedAt: now,
				conditionBefore: machineRecord.condition,
				conditionAfter,
				cashCollectedMinor,
				counterReadingBefore,
				counterReadingAfter,
				notes: notes || null,
				idempotencyKey,
				createdAt: now
			})
		];

		for (const line of lineResults) {
			statements.push(
				db.insert(serviceVisitLine).values({
					id: crypto.randomUUID(),
					serviceVisitId: visitId,
					slotId: line.slot.id,
					productId: line.product.id,
					productSkuSnapshot: line.product.sku,
					productNameSnapshot: line.product.name,
					previousVerifiedQuantity: line.slot.lastVerifiedQuantity,
					sellableRemainingQuantity: line.sellableRemainingQuantity,
					removedQuantity: line.removedQuantity,
					refillQuantity: line.refillQuantity,
					resultingQuantity: line.result.resultingQuantity,
					inferredDispensedQuantity: line.result.inferredDispensedQuantity,
					purchasePriceMinorSnapshot: sql<number>`case when
						exists (
							select 1 from ${product}
							where ${product.id} = ${line.product.id}
								and ${product.updatedAt} = ${line.product.updatedAt.getTime()}
								and ${product.archivedAt} is null
						)
						and exists (
							select 1 from ${location}
							where ${location.id} = ${locationRecord.id}
								and ${location.updatedAt} = ${locationRecord.updatedAt.getTime()}
								and ${location.archivedAt} is null
						)
						and exists (
							select 1 from ${machine}
							where ${machine.id} = ${machineRecord.id}
								and ${machine.updatedAt} = ${machineRecord.updatedAt.getTime()}
								and ${machine.locationId} = ${machineRecord.locationId}
								and ${machine.archivedAt} is null
						)
					then ${line.product.purchasePriceMinor} else -1 end`,
					salePriceMinorSnapshot:
						line.slot.salePriceOverrideMinor ?? line.product.defaultSalePriceMinor,
					estimatedRevenueMinor: line.result.estimatedRevenueMinor,
					estimatedCostMinor: line.result.estimatedCostMinor,
					estimatedGrossProfitMinor: line.result.estimatedGrossProfitMinor,
					createdAt: now
				}),
				db
					.update(machineSlot)
					.set({
						lastVerifiedQuantity: sql<number>`case when
							${machineSlot.updatedAt} = ${line.slot.updatedAt.getTime()}
							and ${machineSlot.lastVerifiedQuantity} = ${line.slot.lastVerifiedQuantity}
							and ${machineSlot.productId} = ${line.slot.productId}
							and ${machineSlot.archivedAt} is null
						then ${line.result.resultingQuantity} else -1 end`,
						lastVerifiedAt: now,
						lastVerifiedByUserId: actor.id,
						updatedAt: now
					})
					.where(eq(machineSlot.id, line.slot.id))
			);

			if (line.refillQuantity > 0) {
				statements.push(
					db.insert(inventoryMovement).values({
						id: crypto.randomUUID(),
						productId: line.product.id,
						locationId: machineRecord.locationId,
						machineId: machineRecord.id,
						slotId: line.slot.id,
						serviceVisitId: visitId,
						type: 'machine_refill',
						quantityDelta: -line.refillQuantity,
						reason: `Transferred from location reserve into slot ${line.slot.code}`,
						actorUserId: actor.id,
						actorNameSnapshot: actor.name,
						createdAt: now
					})
				);
			}
			if (line.removedQuantity > 0) {
				statements.push(
					db.insert(inventoryMovement).values({
						id: crypto.randomUUID(),
						productId: line.product.id,
						locationId: machineRecord.locationId,
						machineId: machineRecord.id,
						slotId: line.slot.id,
						serviceVisitId: visitId,
						type: 'machine_removal',
						quantityDelta: -line.removedQuantity,
						reason: `Damaged or expired units removed from slot ${line.slot.code}`,
						actorUserId: actor.id,
						actorNameSnapshot: actor.name,
						createdAt: now
					})
				);
			}
			if (line.result.requiresCountCorrection) {
				const correction =
					line.sellableRemainingQuantity + line.removedQuantity - line.result.availableBeforeCount;
				statements.push(
					db.insert(inventoryMovement).values({
						id: crypto.randomUUID(),
						productId: line.product.id,
						locationId: machineRecord.locationId,
						machineId: machineRecord.id,
						slotId: line.slot.id,
						serviceVisitId: visitId,
						type: 'machine_count_correction',
						quantityDelta: correction,
						reason: `Physical count exceeded expected stock in slot ${line.slot.code}`,
						actorUserId: actor.id,
						actorNameSnapshot: actor.name,
						createdAt: now
					})
				);
			}
		}

		for (const [productId, refillQuantity] of refillsByProduct) {
			if (!refillQuantity) continue;
			const reserveLine = reserveByProduct.get(productId);
			if (!reserveLine) {
				return fail(400, { message: 'A required reserve stock line is missing.' });
			}
			statements.push(
				db
					.update(locationInventory)
					.set({
						quantity: sql<number>`case when
							${locationInventory.updatedAt} = ${reserveLine.updatedAt.getTime()}
							and ${locationInventory.quantity} = ${reserveLine.quantity}
						then ${locationInventory.quantity} - ${refillQuantity} else -1 end`,
						updatedAt: now
					})
					.where(
						and(
							eq(locationInventory.id, reserveLine.id),
							eq(locationInventory.locationId, machineRecord.locationId)
						)
					)
			);
		}

		const refilledAnySlot = lineResults.some((line) => line.refillQuantity > 0);
		statements.push(
			db
				.update(machine)
				.set({
					condition: sql<MachineCondition>`case when
						${machine.updatedAt} = ${machineRecord.updatedAt.getTime()}
						and ${machine.locationId} = ${machineRecord.locationId}
						and ${machine.archivedAt} is null
					then ${conditionAfter} else '__snapshot_conflict__' end`,
					lastInspectedAt: now,
					lastRefilledAt: refilledAnySlot ? now : machineRecord.lastRefilledAt,
					updatedAt: now
				})
				.where(eq(machine.id, machineRecord.id))
		);

		if (issueDescription) {
			const issueId = crypto.randomUUID();
			statements.push(
				db.insert(machineIssue).values({
					id: issueId,
					machineId: machineRecord.id,
					serviceVisitId: visitId,
					severity: issueSeverity,
					description: issueDescription,
					state: 'open',
					reportedByUserId: actor.id,
					reporterNameSnapshot: actor.name,
					reportedAt: now
				}),
				auditInsert(db, actor, {
					action: 'report_issue',
					entityType: 'machine_issue',
					entityId: issueId,
					summary: `Reported ${issueSeverity} issue during service of ${machineRecord.name}`,
					after: { severity: issueSeverity, description: issueDescription, state: 'open' },
					metadata: { serviceVisitId: visitId },
					locationId: machineRecord.locationId,
					machineId: machineRecord.id
				})
			);
		}

		const totals = lineResults.reduce(
			(accumulator, line) => ({
				refilled: accumulator.refilled + line.refillQuantity,
				removed: accumulator.removed + line.removedQuantity,
				dispensed: accumulator.dispensed + line.result.inferredDispensedQuantity,
				revenueMinor: accumulator.revenueMinor + line.result.estimatedRevenueMinor,
				costMinor: accumulator.costMinor + line.result.estimatedCostMinor,
				profitMinor: accumulator.profitMinor + line.result.estimatedGrossProfitMinor
			}),
			{ refilled: 0, removed: 0, dispensed: 0, revenueMinor: 0, costMinor: 0, profitMinor: 0 }
		);
		statements.push(
			auditInsert(db, actor, {
				action: 'complete_service_visit',
				entityType: 'service_visit',
				entityId: visitId,
				summary: `Serviced ${machineRecord.name}: verified ${lineResults.length} slots and refilled ${totals.refilled} units`,
				before: {
					condition: machineRecord.condition,
					slots: lineResults.map((line) => ({
						slotId: line.slot.id,
						quantity: line.slot.lastVerifiedQuantity
					}))
				},
				after: {
					condition: conditionAfter,
					totals,
					slots: lineResults.map((line) => ({
						slotId: line.slot.id,
						productId: line.product.id,
						previousQuantity: line.slot.lastVerifiedQuantity,
						remainingQuantity: line.sellableRemainingQuantity,
						removedQuantity: line.removedQuantity,
						refillQuantity: line.refillQuantity,
						resultingQuantity: line.result.resultingQuantity
					})),
					reserve: [...refillsByProduct].map(([productId, refillQuantity]) => ({
						productId,
						beforeQuantity: reserveByProduct.get(productId)?.quantity ?? 0,
						refillQuantity,
						afterQuantity: (reserveByProduct.get(productId)?.quantity ?? 0) - refillQuantity
					})),
					cashCollectedMinor,
					counterReadingBefore,
					counterReadingAfter,
					correctionSlots: correctionLines.map((line) => line.slot.code)
				},
				locationId: machineRecord.locationId,
				machineId: machineRecord.id
			})
		);

		try {
			await db.batch(statements as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]);
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			if (detail.includes('UNIQUE') && detail.includes('idempotency')) {
				return fail(409, { message: 'This visit was already submitted.' });
			}
			if (detail.includes('CHECK')) {
				return fail(409, {
					message:
						'This machine, its products, or its reserve changed while the visit was being saved. Reload and count again.'
				});
			}
			return fail(500, { message: 'The visit could not be saved. No stock changes were applied.' });
		}

		redirect(303, `/machines/${machineRecord.id}?visit=${visitId}`);
	}
};
