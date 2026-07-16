import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';

export function dbFor(event: RequestEvent) {
	const d1 = event.platform?.env.DB;
	if (!d1) error(500, 'D1 binding is unavailable.');
	return getDb(d1);
}

export function requireEmployee(event: RequestEvent) {
	if (!event.locals.user) redirect(303, '/login');
	return event.locals.user;
}

export function cleanText(value: FormDataEntryValue | null, maxLength = 240): string {
	return value?.toString().trim().slice(0, maxLength) ?? '';
}

export function integerField(
	value: FormDataEntryValue | null,
	label: string,
	options: { min?: number; max?: number } = {}
): number {
	const min = options.min ?? 0;
	const max = options.max ?? Number.MAX_SAFE_INTEGER;
	const raw = value?.toString().trim() ?? '';
	if (!raw) {
		throw new RangeError(`${label} is required.`);
	}
	const parsed = Number(raw);
	if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
		throw new RangeError(`${label} must be a whole number between ${min} and ${max}.`);
	}
	return parsed;
}

export function moneyField(value: FormDataEntryValue | null, label: string): number {
	const normalized = value?.toString().trim().replace(',', '.') ?? '';
	if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
		throw new RangeError(`${label} must be a positive amount with at most two decimals.`);
	}
	return Math.round(Number(normalized) * 100);
}
