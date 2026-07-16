export function formatMoney(minor: number, currency = 'EUR', locale = 'en-GB'): string {
	return new Intl.NumberFormat(locale, {
		style: 'currency',
		currency,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(minor / 100);
}

export function formatDate(
	value: Date | string | number | null | undefined,
	timeZone = 'Europe/Berlin',
	options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
): string {
	if (!value) return 'Never';
	return new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(new Date(value));
}

export function formatDateTime(
	value: Date | string | number | null | undefined,
	timeZone = 'Europe/Berlin'
): string {
	return formatDate(value, timeZone, {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

export function relativeTime(
	value: Date | string | number | null | undefined,
	timeZone = 'Europe/Berlin'
): string {
	if (!value) return 'Never';
	const elapsed = Date.now() - new Date(value).getTime();
	const minutes = Math.max(0, Math.floor(elapsed / 60_000));
	if (minutes < 1) return 'Just now';
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}d ago`;
	return formatDate(value, timeZone);
}

export function initials(name: string): string {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0])
		.join('');
}

export function titleCase(value: string): string {
	return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
