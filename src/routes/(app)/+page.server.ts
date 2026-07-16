import { desc } from 'drizzle-orm';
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
	serviceVisitLine
} from '$lib/server/db/schema';
import { dbFor } from '$lib/server/request';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [
		cities,
		locations,
		machines,
		products,
		slots,
		reserve,
		issues,
		visits,
		visitLines,
		recentActivity
	] = await Promise.all([
		db.select().from(city),
		db.select().from(location),
		db.select().from(machine),
		db.select().from(product),
		db.select().from(machineSlot),
		db.select().from(locationInventory),
		db.select().from(machineIssue),
		db.select().from(serviceVisit),
		db.select().from(serviceVisitLine),
		db.select().from(auditEvent).orderBy(desc(auditEvent.occurredAt)).limit(8)
	]);

	const cityById = new Map(cities.map((item) => [item.id, item]));
	const locationById = new Map(locations.map((item) => [item.id, item]));
	const productById = new Map(products.map((item) => [item.id, item]));
	const slotsByMachine = new Map<string, typeof slots>();

	for (const slot of slots) {
		const entries = slotsByMachine.get(slot.machineId) ?? [];
		entries.push(slot);
		slotsByMachine.set(slot.machineId, entries);
	}

	const machineSummaries = machines
		.filter((item) => !item.archivedAt)
		.map((item) => {
			const machineSlots = slotsByMachine.get(item.id)?.filter((slot) => !slot.archivedAt) ?? [];
			const current = machineSlots.reduce((sum, slot) => sum + slot.lastVerifiedQuantity, 0);
			const target = machineSlots.reduce((sum, slot) => sum + slot.targetQuantity, 0);
			const lowSlots = machineSlots.filter(
				(slot) => slot.lastVerifiedQuantity <= slot.refillThreshold
			).length;
			const machineLocation = locationById.get(item.locationId);
			const machineCity = machineLocation ? cityById.get(machineLocation.cityId) : undefined;
			const refillVisit = visits.find(
				(visit) =>
					visit.machineId === item.id &&
					visit.completedAt &&
					item.lastRefilledAt &&
					Math.abs(visit.completedAt.getTime() - item.lastRefilledAt.getTime()) < 1_000
			);

			return {
				id: item.id,
				name: item.name,
				assetCode: item.assetCode,
				condition: item.condition,
				lastRefilledAt: item.lastRefilledAt,
				lastRefilledBy: refillVisit?.performerNameSnapshot ?? null,
				locationName: machineLocation?.name ?? 'Unknown location',
				cityName: machineCity?.name ?? 'Unknown city',
				current,
				target,
				fillPercent: target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0,
				lowSlots,
				slotCount: machineSlots.length
			};
		})
		.sort((a, b) => {
			if (a.condition !== 'operational' && b.condition === 'operational') return -1;
			if (a.condition === 'operational' && b.condition !== 'operational') return 1;
			return a.fillPercent - b.fillPercent;
		});

	const reserveValue = reserve.reduce((sum, item) => {
		const itemProduct = productById.get(item.productId);
		return sum + item.quantity * (itemProduct?.purchasePriceMinor ?? 0);
	}, 0);
	const machineStockValue = slots.reduce((sum, slot) => {
		const itemProduct = productById.get(slot.productId);
		return sum + slot.lastVerifiedQuantity * (itemProduct?.purchasePriceMinor ?? 0);
	}, 0);
	const estimatedRevenue = visitLines.reduce((sum, line) => sum + line.estimatedRevenueMinor, 0);
	const estimatedCost = visitLines.reduce((sum, line) => sum + line.estimatedCostMinor, 0);
	const cashCollected = visits.reduce((sum, visit) => sum + (visit.cashCollectedMinor ?? 0), 0);

	const attentionMachines = machineSummaries.filter(
		(item) => item.lowSlots > 0 || item.condition !== 'operational'
	);
	const lowReserveLines = reserve.filter((item) => item.quantity <= item.refillThreshold);

	return {
		metrics: {
			machineCount: machineSummaries.length,
			operationalCount: machineSummaries.filter((item) => item.condition === 'operational').length,
			locationCount: locations.filter((item) => !item.archivedAt).length,
			openIssueCount: issues.filter((item) => item.state === 'open').length,
			lowReserveCount: lowReserveLines.length,
			estimatedRevenue,
			estimatedProfit: estimatedRevenue - estimatedCost,
			cashCollected,
			cashVariance: cashCollected - estimatedRevenue,
			stockValue: reserveValue + machineStockValue
		},
		machineSummaries: machineSummaries.slice(0, 6),
		attentionCount: attentionMachines.length,
		recentActivity
	};
};
