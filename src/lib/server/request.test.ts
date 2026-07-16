import { describe, expect, test } from 'bun:test';
import { integerField } from './request';

describe('integerField', () => {
	test('rejects missing and blank required values instead of coercing them to zero', () => {
		expect(() => integerField(null, 'Count')).toThrow('Count is required.');
		expect(() => integerField('', 'Count')).toThrow('Count is required.');
		expect(() => integerField('   ', 'Count')).toThrow('Count is required.');
	});

	test('accepts an explicit zero when the field allows it', () => {
		expect(integerField('0', 'Count', { min: 0, max: 20 })).toBe(0);
	});
});
