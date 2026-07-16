type Timestamp = Date | null;

export interface ServiceSnapshotInput {
	machine: {
		id: string;
		locationId: string;
		condition: string;
		updatedAt: Date;
		archivedAt: Timestamp;
	};
	location: {
		id: string;
		updatedAt: Date;
		archivedAt: Timestamp;
	};
	slots: Array<{
		id: string;
		productId: string;
		capacity: number;
		targetQuantity: number;
		refillThreshold: number;
		salePriceOverrideMinor: number | null;
		lastVerifiedQuantity: number;
		lastVerifiedAt: Timestamp;
		updatedAt: Date;
		archivedAt: Timestamp;
	}>;
	products: Array<{
		id: string;
		sku: string;
		name: string;
		purchasePriceMinor: number;
		defaultSalePriceMinor: number;
		updatedAt: Date;
		archivedAt: Timestamp;
	}>;
	reserve: Array<{
		id: string;
		productId: string;
		quantity: number;
		refillThreshold: number;
		updatedAt: Date;
	}>;
}

const timestamp = (value: Timestamp) => value?.getTime() ?? null;

/** Build a deterministic representation of every value trusted by a service form. */
export function canonicalServiceSnapshot(input: ServiceSnapshotInput): string {
	const productIds = new Set(input.slots.map((slot) => slot.productId));
	return JSON.stringify({
		machine: {
			id: input.machine.id,
			locationId: input.machine.locationId,
			condition: input.machine.condition,
			updatedAt: input.machine.updatedAt.getTime(),
			archivedAt: timestamp(input.machine.archivedAt)
		},
		location: {
			id: input.location.id,
			updatedAt: input.location.updatedAt.getTime(),
			archivedAt: timestamp(input.location.archivedAt)
		},
		slots: input.slots
			.map((slot) => ({
				id: slot.id,
				productId: slot.productId,
				capacity: slot.capacity,
				targetQuantity: slot.targetQuantity,
				refillThreshold: slot.refillThreshold,
				salePriceOverrideMinor: slot.salePriceOverrideMinor,
				lastVerifiedQuantity: slot.lastVerifiedQuantity,
				lastVerifiedAt: timestamp(slot.lastVerifiedAt),
				updatedAt: slot.updatedAt.getTime(),
				archivedAt: timestamp(slot.archivedAt)
			}))
			.sort((a, b) => a.id.localeCompare(b.id)),
		products: input.products
			.filter((item) => productIds.has(item.id))
			.map((item) => ({
				id: item.id,
				sku: item.sku,
				name: item.name,
				purchasePriceMinor: item.purchasePriceMinor,
				defaultSalePriceMinor: item.defaultSalePriceMinor,
				updatedAt: item.updatedAt.getTime(),
				archivedAt: timestamp(item.archivedAt)
			}))
			.sort((a, b) => a.id.localeCompare(b.id)),
		reserve: input.reserve
			.filter((item) => productIds.has(item.productId))
			.map((item) => ({
				id: item.id,
				productId: item.productId,
				quantity: item.quantity,
				refillThreshold: item.refillThreshold,
				updatedAt: item.updatedAt.getTime()
			}))
			.sort((a, b) => a.id.localeCompare(b.id))
	});
}

/** Sign the snapshot so a browser cannot forge a newer service-form version. */
export async function signServiceSnapshot(
	input: ServiceSnapshotInput,
	secret: string
): Promise<string> {
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const signature = await crypto.subtle.sign(
		'HMAC',
		key,
		encoder.encode(canonicalServiceSnapshot(input))
	);
	return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
