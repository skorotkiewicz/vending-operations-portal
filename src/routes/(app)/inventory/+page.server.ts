import { and, desc, eq, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import {
	city,
	inventoryMovement,
	location,
	locationInventory,
	machine,
	machineSlot,
	product,
	user
} from '$lib/server/db/schema';
import { cleanText, dbFor, integerField, requireEmployee } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [cities, locations, machines, products, reserve, slots, employees, movements] =
		await Promise.all([
			db.select().from(city),
			db.select().from(location),
			db.select().from(machine),
			db.select().from(product),
			db.select().from(locationInventory),
			db.select().from(machineSlot),
			db.select().from(user),
			db.select().from(inventoryMovement).orderBy(desc(inventoryMovement.createdAt)).limit(20)
		]);

	const cityById = new Map(cities.map((item) => [item.id, item]));
	const locationById = new Map(locations.map((item) => [item.id, item]));
	const machineById = new Map(machines.map((item) => [item.id, item]));
	const productById = new Map(products.map((item) => [item.id, item]));
	const employeeById = new Map(employees.map((item) => [item.id, item]));

	const locationOptions = locations
		.filter((item) => !item.archivedAt)
		.map((item) => ({
			...item,
			cityName: cityById.get(item.cityId)?.name ?? 'Unknown city'
		}))
		.sort((a, b) => a.cityName.localeCompare(b.cityName) || a.name.localeCompare(b.name));
	const productOptions = products.filter((item) => !item.archivedAt);

	return {
		locations: locationOptions,
		products: productOptions,
		reserve: reserve
			.map((item) => {
				const stockLocation = locationById.get(item.locationId);
				const stockProduct = productById.get(item.productId);
				return {
					...item,
					locationName: stockLocation?.name ?? 'Unknown location',
					cityName: stockLocation
						? (cityById.get(stockLocation.cityId)?.name ?? 'Unknown city')
						: 'Unknown city',
					productName: stockProduct?.name ?? 'Unknown product',
					sku: stockProduct?.sku ?? '—',
					purchasePriceMinor: stockProduct?.purchasePriceMinor ?? 0,
					valueMinor: item.quantity * (stockProduct?.purchasePriceMinor ?? 0),
					verifiedBy: item.lastVerifiedByUserId
						? (employeeById.get(item.lastVerifiedByUserId)?.name ?? 'Former employee')
						: null,
					isLow: item.quantity <= item.refillThreshold
				};
			})
			.sort(
				(a, b) =>
					a.cityName.localeCompare(b.cityName) ||
					a.locationName.localeCompare(b.locationName) ||
					a.productName.localeCompare(b.productName)
			),
		machineStock: slots
			.filter((item) => !item.archivedAt)
			.map((item) => {
				const stockMachine = machineById.get(item.machineId);
				const stockLocation = stockMachine ? locationById.get(stockMachine.locationId) : undefined;
				const stockProduct = productById.get(item.productId);
				return {
					...item,
					machineName: stockMachine?.name ?? 'Unknown machine',
					assetCode: stockMachine?.assetCode ?? '—',
					locationName: stockLocation?.name ?? 'Unknown location',
					productName: stockProduct?.name ?? 'Unknown product',
					sku: stockProduct?.sku ?? '—',
					valueMinor: item.lastVerifiedQuantity * (stockProduct?.purchasePriceMinor ?? 0),
					verifiedBy: item.lastVerifiedByUserId
						? (employeeById.get(item.lastVerifiedByUserId)?.name ?? 'Former employee')
						: null,
					isLow: item.lastVerifiedQuantity <= item.refillThreshold
				};
			})
			.sort(
				(a, b) =>
					a.locationName.localeCompare(b.locationName) ||
					a.machineName.localeCompare(b.machineName) ||
					a.code.localeCompare(b.code)
			),
		movements: movements.map((item) => {
			const movementLocation = item.locationId ? locationById.get(item.locationId) : undefined;
			const movementMachine = item.machineId ? machineById.get(item.machineId) : undefined;
			return {
				...item,
				productName: productById.get(item.productId)?.name ?? 'Unknown product',
				locationName: movementLocation?.name ?? null,
				machineName: movementMachine?.name ?? null
			};
		})
	};
};

export const actions: Actions = {
	receive: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const locationId = cleanText(formData.get('locationId'), 80);
		const productId = cleanText(formData.get('productId'), 80);
		const reference = cleanText(formData.get('reference'), 300);
		let quantity: number;
		let threshold: number;
		try {
			quantity = integerField(formData.get('quantity'), 'Received quantity', {
				min: 1,
				max: 100_000
			});
			threshold = integerField(formData.get('threshold'), 'Low-stock threshold', {
				min: 0,
				max: 100_000
			});
		} catch (cause) {
			return fail(400, { message: cause instanceof Error ? cause.message : 'Invalid quantity.' });
		}

		const [[stockLocation], [stockProduct]] = await Promise.all([
			db.select().from(location).where(eq(location.id, locationId)).limit(1),
			db.select().from(product).where(eq(product.id, productId)).limit(1)
		]);
		if (!stockLocation || stockLocation.archivedAt || !stockProduct || stockProduct.archivedAt) {
			return fail(400, { message: 'Choose an active location and product.' });
		}

		const [before] = await db
			.select()
			.from(locationInventory)
			.where(
				and(
					eq(locationInventory.locationId, locationId),
					eq(locationInventory.productId, productId)
				)
			)
			.limit(1);
		const resultingQuantity = (before?.quantity ?? 0) + quantity;
		const inventoryId = before?.id ?? crypto.randomUUID();
		const now = new Date();
		const stockMutation = before
			? db
					.update(locationInventory)
					.set({
						quantity: sql<number>`case when
							${locationInventory.updatedAt} = ${before.updatedAt.getTime()}
							and ${locationInventory.quantity} = ${before.quantity}
						then ${resultingQuantity} else -1 end`,
						refillThreshold: threshold,
						lastVerifiedAt: now,
						lastVerifiedByUserId: actor.id,
						updatedAt: now
					})
					.where(eq(locationInventory.id, inventoryId))
			: db.insert(locationInventory).values({
					id: inventoryId,
					locationId,
					productId,
					quantity: resultingQuantity,
					refillThreshold: threshold,
					lastVerifiedAt: now,
					lastVerifiedByUserId: actor.id
				});

		try {
			await db.batch([
				stockMutation,
				db.insert(inventoryMovement).values({
					id: crypto.randomUUID(),
					productId,
					locationId,
					type: 'location_receipt',
					quantityDelta: quantity,
					reason: reference || 'Location stock receipt',
					actorUserId: actor.id,
					actorNameSnapshot: actor.name,
					createdAt: now
				}),
				auditInsert(db, actor, {
					action: 'receive_stock',
					entityType: 'location_inventory',
					entityId: inventoryId,
					summary: `Received ${quantity} × ${stockProduct.name} at ${stockLocation.name}`,
					before,
					after: { quantity: resultingQuantity, refillThreshold: threshold },
					metadata: { reference },
					locationId
				})
			]);
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			if (detail.includes('CHECK') || detail.includes('UNIQUE')) {
				return fail(409, {
					message: 'Reserve stock changed while this receipt was open. Reload and enter it again.'
				});
			}
			return fail(500, { message: 'The receipt could not be saved. No stock was changed.' });
		}
		return { success: `Received ${quantity} × ${stockProduct.name}.` };
	},
	adjust: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const reason = cleanText(formData.get('reason'), 500);
		let newQuantity: number;
		let threshold: number;
		try {
			newQuantity = integerField(formData.get('newQuantity'), 'Verified quantity', {
				min: 0,
				max: 100_000
			});
			threshold = integerField(formData.get('threshold'), 'Low-stock threshold', {
				min: 0,
				max: 100_000
			});
		} catch (cause) {
			return fail(400, { message: cause instanceof Error ? cause.message : 'Invalid quantity.' });
		}
		if (reason.length < 3) {
			return fail(400, { message: 'A reason is required for a stock correction.' });
		}

		const [before] = await db
			.select()
			.from(locationInventory)
			.where(eq(locationInventory.id, id))
			.limit(1);
		if (!before) return fail(404, { message: 'Reserve stock line not found.' });
		const [stockProduct] = await db
			.select()
			.from(product)
			.where(eq(product.id, before.productId))
			.limit(1);
		const difference = newQuantity - before.quantity;
		const now = new Date();
		const update = db
			.update(locationInventory)
			.set({
				quantity: sql<number>`case when
					${locationInventory.updatedAt} = ${before.updatedAt.getTime()}
					and ${locationInventory.quantity} = ${before.quantity}
				then ${newQuantity} else -1 end`,
				refillThreshold: threshold,
				lastVerifiedAt: now,
				lastVerifiedByUserId: actor.id,
				updatedAt: now
			})
			.where(eq(locationInventory.id, id));
		const audit = auditInsert(db, actor, {
			action: 'adjust_stock',
			entityType: 'location_inventory',
			entityId: id,
			summary: `Corrected ${stockProduct?.name ?? 'reserve stock'} from ${before.quantity} to ${newQuantity}`,
			before,
			after: { quantity: newQuantity, refillThreshold: threshold },
			metadata: { reason },
			locationId: before.locationId
		});

		try {
			if (difference) {
				await db.batch([
					update,
					db.insert(inventoryMovement).values({
						id: crypto.randomUUID(),
						productId: before.productId,
						locationId: before.locationId,
						type: 'location_adjustment',
						quantityDelta: difference,
						reason,
						actorUserId: actor.id,
						actorNameSnapshot: actor.name,
						createdAt: now
					}),
					audit
				]);
			} else {
				await db.batch([update, audit]);
			}
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			if (detail.includes('CHECK')) {
				return fail(409, {
					message:
						'Reserve stock changed while this correction was open. Reload and verify it again.'
				});
			}
			return fail(500, { message: 'The correction could not be saved. No stock was changed.' });
		}
		return { success: 'Reserve stock was verified and updated.' };
	}
};
