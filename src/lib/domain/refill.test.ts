import { describe, expect, test } from 'bun:test';
import {
	calculateServiceLine,
	estimateCurrentQuantity,
	planningStockStatus,
	predictedDaysRemaining
} from './refill';

describe('calculateServiceLine', () => {
	test('separates inferred dispensing, damaged stock, and refill quantities', () => {
		const result = calculateServiceLine({
			previousVerifiedQuantity: 20,
			sellableRemainingQuantity: 6,
			removedQuantity: 2,
			refillQuantity: 14,
			capacity: 24,
			purchasePriceMinor: 70,
			salePriceMinor: 180
		});

		expect(result).toEqual({
			availableBeforeCount: 20,
			inferredDispensedQuantity: 12,
			resultingQuantity: 20,
			estimatedRevenueMinor: 2160,
			estimatedCostMinor: 840,
			estimatedGrossProfitMinor: 1320,
			unitMarginMinor: 110,
			marginBasisPoints: 6111,
			requiresCountCorrection: false
		});
	});

	test('flags a count above the available quantity', () => {
		const result = calculateServiceLine({
			previousVerifiedQuantity: 5,
			sellableRemainingQuantity: 7,
			removedQuantity: 0,
			refillQuantity: 0,
			capacity: 10,
			purchasePriceMinor: 50,
			salePriceMinor: 100
		});

		expect(result.requiresCountCorrection).toBe(true);
		expect(result.inferredDispensedQuantity).toBe(0);
	});

	test('rejects resulting stock above slot capacity', () => {
		expect(() =>
			calculateServiceLine({
				previousVerifiedQuantity: 10,
				sellableRemainingQuantity: 8,
				removedQuantity: 0,
				refillQuantity: 5,
				capacity: 12,
				purchasePriceMinor: 50,
				salePriceMinor: 100
			})
		).toThrow('resultingQuantity cannot exceed slot capacity');
	});
});

describe('stock estimates', () => {
	test('returns no estimate when there is insufficient history', () => {
		expect(
			estimateCurrentQuantity({
				verifiedQuantity: 12,
				averageDailyDepletion: null,
				daysSinceVerification: 3
			})
		).toBeNull();
	});

	test('never estimates below zero', () => {
		expect(
			estimateCurrentQuantity({
				verifiedQuantity: 4,
				averageDailyDepletion: 3,
				daysSinceVerification: 5
			})
		).toBe(0);
	});

	test('calculates predicted days only with positive depletion history', () => {
		expect(predictedDaysRemaining(12, 3)).toBe(4);
		expect(predictedDaysRemaining(12, 0)).toBeNull();
		expect(predictedDaysRemaining(null, 3)).toBeNull();
	});

	test('keeps a never-verified zero slot unknown', () => {
		expect(
			planningStockStatus({
				hasPhysicalVerification: false,
				planningQuantity: 0,
				refillThreshold: 5,
				averageDailyDepletion: null
			})
		).toBe('unknown');
	});
});
