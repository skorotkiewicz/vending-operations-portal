import { eq } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { auditInsert } from '$lib/server/audit';
import { locationInventory, machineSlot, product, serviceVisitLine } from '$lib/server/db/schema';
import { cleanText, dbFor, moneyField, requireEmployee } from '$lib/server/request';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [products, slots, inventory, visitLines] = await Promise.all([
		db.select().from(product),
		db.select().from(machineSlot),
		db.select().from(locationInventory),
		db.select().from(serviceVisitLine)
	]);

	return {
		products: products
			.map((item) => {
				const productSlots = slots.filter((slot) => slot.productId === item.id && !slot.archivedAt);
				const reserve = inventory
					.filter((stock) => stock.productId === item.id)
					.reduce((sum, stock) => sum + stock.quantity, 0);
				const dispensed = visitLines
					.filter((line) => line.productId === item.id)
					.reduce((sum, line) => sum + line.inferredDispensedQuantity, 0);
				const marginMinor = item.defaultSalePriceMinor - item.purchasePriceMinor;
				return {
					...item,
					marginMinor,
					marginPercent: item.defaultSalePriceMinor
						? Math.round((marginMinor / item.defaultSalePriceMinor) * 1000) / 10
						: 0,
					slotCount: productSlots.length,
					reserve,
					dispensed
				};
			})
			.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
	};
};

export const actions: Actions = {
	save: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const sku = cleanText(formData.get('sku'), 60).toUpperCase();
		const name = cleanText(formData.get('name'), 120);
		const category = cleanText(formData.get('category'), 80) || 'Snacks';
		let purchasePriceMinor: number;
		let defaultSalePriceMinor: number;

		try {
			purchasePriceMinor = moneyField(formData.get('purchasePrice'), 'Purchase price');
			defaultSalePriceMinor = moneyField(formData.get('salePrice'), 'Selling price');
		} catch (cause) {
			return fail(400, { message: cause instanceof Error ? cause.message : 'Enter valid prices.' });
		}
		if (sku.length < 2 || name.length < 2) {
			return fail(400, { message: 'SKU and product name are required.' });
		}

		const values = {
			sku,
			name,
			category,
			purchasePriceMinor,
			defaultSalePriceMinor,
			updatedAt: new Date()
		};
		try {
			if (id) {
				const [before] = await db.select().from(product).where(eq(product.id, id)).limit(1);
				if (!before) return fail(404, { message: 'Product not found.' });
				await db.batch([
					db.update(product).set(values).where(eq(product.id, id)),
					auditInsert(db, actor, {
						action: 'update',
						entityType: 'product',
						entityId: id,
						summary: `Updated ${name} prices and details`,
						before,
						after: values
					})
				]);
				return { success: `${name} was updated. Historical visit prices were preserved.` };
			}

			const productId = crypto.randomUUID();
			await db.batch([
				db.insert(product).values({ id: productId, ...values }),
				auditInsert(db, actor, {
					action: 'create',
					entityType: 'product',
					entityId: productId,
					summary: `Created ${name} product`,
					after: values
				})
			]);
			return { success: `${name} was created.` };
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : '';
			return fail(400, {
				message: detail.includes('UNIQUE')
					? 'That SKU is already in use.'
					: 'The product could not be saved.'
			});
		}
	},
	archive: async (event) => {
		const actor = requireEmployee(event);
		const db = dbFor(event);
		const formData = await event.request.formData();
		const id = cleanText(formData.get('id'), 80);
		const [before] = await db.select().from(product).where(eq(product.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Product not found.' });
		const archivedAt = before.archivedAt ? null : new Date();
		if (archivedAt) {
			const [assignedSlots, reserve] = await Promise.all([
				db.select().from(machineSlot).where(eq(machineSlot.productId, before.id)),
				db.select().from(locationInventory).where(eq(locationInventory.productId, before.id))
			]);
			if (assignedSlots.some((slot) => !slot.archivedAt)) {
				return fail(409, {
					message: 'Reassign or archive every active slot before archiving this product.'
				});
			}
			if (reserve.some((item) => item.quantity > 0)) {
				return fail(409, {
					message: 'Correct all location reserve stock to zero before archiving this product.'
				});
			}
		}
		await db.batch([
			db.update(product).set({ archivedAt, updatedAt: new Date() }).where(eq(product.id, id)),
			auditInsert(db, actor, {
				action: archivedAt ? 'archive' : 'restore',
				entityType: 'product',
				entityId: id,
				summary: `${archivedAt ? 'Archived' : 'Restored'} ${before.name}`,
				before,
				after: { ...before, archivedAt }
			})
		]);
		return { success: `${before.name} was ${archivedAt ? 'archived' : 'restored'}.` };
	}
};
