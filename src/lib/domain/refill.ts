export interface ServiceLineInput {
	previousVerifiedQuantity: number;
	knownInboundAdjustments?: number;
	knownOutboundAdjustments?: number;
	sellableRemainingQuantity: number;
	removedQuantity: number;
	refillQuantity: number;
	capacity: number;
	purchasePriceMinor: number;
	salePriceMinor: number;
}

export interface ServiceLineResult {
	availableBeforeCount: number;
	inferredDispensedQuantity: number;
	resultingQuantity: number;
	estimatedRevenueMinor: number;
	estimatedCostMinor: number;
	estimatedGrossProfitMinor: number;
	unitMarginMinor: number;
	marginBasisPoints: number;
	requiresCountCorrection: boolean;
}

const quantityFields = [
	'previousVerifiedQuantity',
	'knownInboundAdjustments',
	'knownOutboundAdjustments',
	'sellableRemainingQuantity',
	'removedQuantity',
	'refillQuantity',
	'capacity'
] as const;

const moneyFields = ['purchasePriceMinor', 'salePriceMinor'] as const;

export function calculateServiceLine(input: ServiceLineInput): ServiceLineResult {
	const normalized = {
		...input,
		knownInboundAdjustments: input.knownInboundAdjustments ?? 0,
		knownOutboundAdjustments: input.knownOutboundAdjustments ?? 0
	};

	for (const field of quantityFields) {
		const value = normalized[field];
		if (!Number.isInteger(value) || value < 0) {
			throw new RangeError(`${field} must be a non-negative integer`);
		}
	}

	for (const field of moneyFields) {
		const value = normalized[field];
		if (!Number.isInteger(value) || value < 0) {
			throw new RangeError(`${field} must be a non-negative integer`);
		}
	}

	const availableBeforeCount = Math.max(
		0,
		normalized.previousVerifiedQuantity +
			normalized.knownInboundAdjustments -
			normalized.knownOutboundAdjustments
	);
	const physicallyAccountedFor = normalized.sellableRemainingQuantity + normalized.removedQuantity;
	const requiresCountCorrection = physicallyAccountedFor > availableBeforeCount;
	const inferredDispensedQuantity = Math.max(0, availableBeforeCount - physicallyAccountedFor);
	const resultingQuantity = normalized.sellableRemainingQuantity + normalized.refillQuantity;

	if (resultingQuantity > normalized.capacity) {
		throw new RangeError('resultingQuantity cannot exceed slot capacity');
	}

	const estimatedRevenueMinor = inferredDispensedQuantity * normalized.salePriceMinor;
	const estimatedCostMinor = inferredDispensedQuantity * normalized.purchasePriceMinor;
	const unitMarginMinor = normalized.salePriceMinor - normalized.purchasePriceMinor;

	return {
		availableBeforeCount,
		inferredDispensedQuantity,
		resultingQuantity,
		estimatedRevenueMinor,
		estimatedCostMinor,
		estimatedGrossProfitMinor: estimatedRevenueMinor - estimatedCostMinor,
		unitMarginMinor,
		marginBasisPoints:
			normalized.salePriceMinor === 0
				? 0
				: Math.round((unitMarginMinor / normalized.salePriceMinor) * 10_000),
		requiresCountCorrection
	};
}

export function estimateCurrentQuantity(input: {
	verifiedQuantity: number;
	averageDailyDepletion: number | null;
	daysSinceVerification: number;
}): number | null {
	if (input.averageDailyDepletion === null) return null;
	if (
		input.verifiedQuantity < 0 ||
		input.averageDailyDepletion < 0 ||
		input.daysSinceVerification < 0
	) {
		throw new RangeError('Estimation inputs cannot be negative');
	}

	return Math.max(
		0,
		Math.round(input.verifiedQuantity - input.averageDailyDepletion * input.daysSinceVerification)
	);
}

export function predictedDaysRemaining(
	estimatedQuantity: number | null,
	averageDailyDepletion: number | null
): number | null {
	if (estimatedQuantity === null || averageDailyDepletion === null || averageDailyDepletion <= 0) {
		return null;
	}

	return Math.max(0, estimatedQuantity / averageDailyDepletion);
}

export type PlanningStockStatus = 'healthy' | 'low_stock' | 'estimated_empty' | 'unknown';

export function planningStockStatus(input: {
	hasPhysicalVerification: boolean;
	planningQuantity: number;
	refillThreshold: number;
	averageDailyDepletion: number | null;
}): PlanningStockStatus {
	if (!input.hasPhysicalVerification) return 'unknown';
	if (input.planningQuantity <= 0) return 'estimated_empty';
	if (input.planningQuantity <= input.refillThreshold) return 'low_stock';
	if (input.averageDailyDepletion === null) return 'unknown';
	return 'healthy';
}
