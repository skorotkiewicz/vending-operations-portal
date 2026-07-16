import {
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
import {
	estimateCurrentQuantity,
	planningStockStatus,
	predictedDaysRemaining
} from '$lib/domain/refill';
import { dbFor } from '$lib/server/request';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = dbFor(event);
	const [cities, locations, machines, slots, products, reserve, visits, lines, issues] =
		await Promise.all([
			db.select().from(city),
			db.select().from(location),
			db.select().from(machine),
			db.select().from(machineSlot),
			db.select().from(product),
			db.select().from(locationInventory),
			db.select().from(serviceVisit),
			db.select().from(serviceVisitLine),
			db.select().from(machineIssue)
		]);
	const cityById = new Map(cities.map((item) => [item.id, item]));
	const locationById = new Map(locations.map((item) => [item.id, item]));
	const productById = new Map(products.map((item) => [item.id, item]));
	const visitById = new Map(visits.map((item) => [item.id, item]));
	const reserveByLocationProduct = new Map(
		reserve.map((item) => [`${item.locationId}:${item.productId}`, item])
	);

	const machineRows = machines
		.filter((item) => !item.archivedAt && item.condition !== 'retired')
		.map((machineRecord) => {
			const machineLocation = locationById.get(machineRecord.locationId);
			const activeSlots = slots.filter(
				(slot) => slot.machineId === machineRecord.id && !slot.archivedAt
			);
			const slotRows = activeSlots.map((slot) => {
				const slotHistory = lines
					.filter((line) => line.slotId === slot.id)
					.map((line) => ({ line, visit: visitById.get(line.serviceVisitId) }))
					.filter((item) => item.visit?.completedAt)
					.sort(
						(a, b) =>
							new Date(a.visit!.completedAt!).getTime() - new Date(b.visit!.completedAt!).getTime()
					);
				let averageDailyDepletion: number | null = null;
				if (slotHistory.length >= 2) {
					const first = slotHistory[0];
					const last = slotHistory.at(-1)!;
					const spanDays = Math.max(
						1,
						(new Date(last.visit!.completedAt!).getTime() -
							new Date(first.visit!.completedAt!).getTime()) /
							86_400_000
					);
					const depletion = slotHistory
						.slice(1)
						.reduce((sum, item) => sum + item.line.inferredDispensedQuantity, 0);
					averageDailyDepletion = depletion / spanDays;
				}
				const daysSinceVerification = slot.lastVerifiedAt
					? Math.max(0, (Date.now() - new Date(slot.lastVerifiedAt).getTime()) / 86_400_000)
					: 0;
				const estimatedQuantity = estimateCurrentQuantity({
					verifiedQuantity: slot.lastVerifiedQuantity,
					averageDailyDepletion,
					daysSinceVerification
				});
				const planningQuantity = estimatedQuantity ?? slot.lastVerifiedQuantity;
				const recommended = slot.lastVerifiedAt
					? Math.max(0, slot.targetQuantity - planningQuantity)
					: 0;
				const stockProduct = productById.get(slot.productId);
				const reserveLine = reserveByLocationProduct.get(
					`${machineRecord.locationId}:${slot.productId}`
				);
				return {
					id: slot.id,
					code: slot.code,
					productId: slot.productId,
					productName: stockProduct?.name ?? 'Unknown product',
					sku: stockProduct?.sku ?? '—',
					verifiedQuantity: slot.lastVerifiedQuantity,
					verifiedAt: slot.lastVerifiedAt,
					estimatedQuantity,
					averageDailyDepletion,
					predictedDays: predictedDaysRemaining(estimatedQuantity, averageDailyDepletion),
					target: slot.targetQuantity,
					threshold: slot.refillThreshold,
					recommended,
					reserve: reserveLine?.quantity ?? 0,
					status: planningStockStatus({
						hasPhysicalVerification: Boolean(slot.lastVerifiedAt),
						planningQuantity,
						refillThreshold: slot.refillThreshold,
						averageDailyDepletion
					})
				};
			});
			const recommended = slotRows.reduce((sum, slot) => sum + slot.recommended, 0);
			const locationName = machineLocation?.name ?? 'Unknown location';
			const cityName = machineLocation
				? (cityById.get(machineLocation.cityId)?.name ?? 'Unknown city')
				: 'Unknown city';
			return {
				id: machineRecord.id,
				name: machineRecord.name,
				assetCode: machineRecord.assetCode,
				condition: machineRecord.condition,
				locationId: machineRecord.locationId,
				locationName,
				cityName,
				lastVerifiedAt: activeSlots
					.map((slot) => slot.lastVerifiedAt?.getTime() ?? 0)
					.sort((a, b) => b - a)[0]
					? new Date(
							activeSlots
								.map((slot) => slot.lastVerifiedAt?.getTime() ?? 0)
								.sort((a, b) => b - a)[0]
						)
					: null,
				slots: slotRows,
				recommended,
				lowSlots: slotRows.filter(
					(slot) => slot.status === 'low_stock' || slot.status === 'estimated_empty'
				).length,
				unknownSlots: slotRows.filter((slot) => slot.status === 'unknown').length,
				openIssues: issues.filter(
					(issue) => issue.machineId === machineRecord.id && issue.state === 'open'
				).length,
				shortfall: false
			};
		})
		.sort((a, b) => {
			if (a.condition !== 'operational' && b.condition === 'operational') return -1;
			if (a.condition === 'operational' && b.condition !== 'operational') return 1;
			if (a.lowSlots !== b.lowSlots) return b.lowSlots - a.lowSlots;
			return b.recommended - a.recommended;
		});

	const picks = new Map<
		string,
		{
			locationId: string;
			locationName: string;
			cityName: string;
			productId: string;
			productName: string;
			recommended: number;
			available: number;
		}
	>();
	for (const machineRecord of machineRows) {
		for (const slot of machineRecord.slots) {
			if (!slot.recommended) continue;
			const key = `${machineRecord.locationId}:${slot.productId}`;
			const current = picks.get(key);
			if (current) {
				current.recommended += slot.recommended;
			} else {
				picks.set(key, {
					locationId: machineRecord.locationId,
					locationName: machineRecord.locationName,
					cityName: machineRecord.cityName,
					productId: slot.productId,
					productName: slot.productName,
					recommended: slot.recommended,
					available: slot.reserve
				});
			}
		}
	}

	const pickRows = [...picks.values()].sort(
		(a, b) =>
			a.cityName.localeCompare(b.cityName) ||
			a.locationName.localeCompare(b.locationName) ||
			a.productName.localeCompare(b.productName)
	);
	const pickByLocationProduct = new Map(
		pickRows.map((item) => [`${item.locationId}:${item.productId}`, item])
	);
	const finalMachineRows = machineRows.map((machineRecord) => {
		const enrichedSlots = machineRecord.slots.map((slot) => {
			const locationPick = pickByLocationProduct.get(
				`${machineRecord.locationId}:${slot.productId}`
			);
			return {
				...slot,
				locationRecommended: locationPick?.recommended ?? slot.recommended,
				locationShortfall: Math.max(
					0,
					(locationPick?.recommended ?? slot.recommended) - slot.reserve
				)
			};
		});
		return {
			...machineRecord,
			slots: enrichedSlots,
			shortfall: enrichedSlots.some((slot) => slot.locationShortfall > 0)
		};
	});

	return {
		machines: finalMachineRows,
		picks: pickRows
	};
};
