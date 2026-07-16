import { describe, expect, test } from 'bun:test';
import {
	canonicalServiceSnapshot,
	signServiceSnapshot,
	type ServiceSnapshotInput
} from './service-snapshot';

const snapshot = (): ServiceSnapshotInput => ({
	machine: {
		id: 'machine-1',
		locationId: 'location-1',
		condition: 'operational',
		updatedAt: new Date(1000),
		archivedAt: null
	},
	location: { id: 'location-1', updatedAt: new Date(1000), archivedAt: null },
	slots: [
		{
			id: 'slot-1',
			productId: 'product-1',
			capacity: 20,
			targetQuantity: 18,
			refillThreshold: 5,
			salePriceOverrideMinor: null,
			lastVerifiedQuantity: 10,
			lastVerifiedAt: new Date(900),
			updatedAt: new Date(1000),
			archivedAt: null
		}
	],
	products: [
		{
			id: 'product-1',
			sku: 'SKU-1',
			name: 'Water',
			purchasePriceMinor: 50,
			defaultSalePriceMinor: 150,
			updatedAt: new Date(1000),
			archivedAt: null
		}
	],
	reserve: [
		{
			id: 'reserve-1',
			productId: 'product-1',
			quantity: 30,
			refillThreshold: 10,
			updatedAt: new Date(1000)
		}
	]
});

describe('service snapshot', () => {
	test('is deterministic regardless of query ordering', () => {
		const first = snapshot();
		const second = snapshot();
		second.products.reverse();
		second.slots.reverse();
		second.reserve.reverse();
		expect(canonicalServiceSnapshot(first)).toBe(canonicalServiceSnapshot(second));
	});

	test('changes its signature when trusted stock changes', async () => {
		const before = snapshot();
		const after = snapshot();
		after.slots[0].lastVerifiedQuantity = 9;

		expect(await signServiceSnapshot(before, 'test-secret-with-enough-entropy')).not.toBe(
			await signServiceSnapshot(after, 'test-secret-with-enough-entropy')
		);
	});
});
