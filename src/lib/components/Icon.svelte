<script module lang="ts">
	export type IconName =
		| 'alert'
		| 'arrow-right'
		| 'audit'
		| 'building'
		| 'calendar'
		| 'cash'
		| 'check'
		| 'chevron-down'
		| 'chevron-right'
		| 'clipboard'
		| 'clock'
		| 'close'
		| 'employees'
		| 'inventory'
		| 'location'
		| 'machine'
		| 'menu'
		| 'more'
		| 'package'
		| 'plus'
		| 'products'
		| 'refill'
		| 'search'
		| 'settings'
		| 'sign-out'
		| 'spark'
		| 'trend'
		| 'warning';
</script>

<script lang="ts">
	let {
		name,
		size = 20,
		strokeWidth = 1.8,
		class: className = ''
	}: { name: IconName; size?: number; strokeWidth?: number; class?: string } = $props();
</script>

<svg
	class={className}
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={strokeWidth}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'package'}
		<path d="m7.5 4.3 9 5.2v10.2l-9-5.2z" /><path d="m16.5 9.5 3-1.7v10.1l-3 1.8" /><path
			d="m7.5 4.3 3-1.7 9 5.2"
		/><path d="m10.5 2.6 9 5.2-3 1.7-9-5.2z" />
	{:else if name === 'check'}
		<path d="m5 12 4 4L19 6" />
	{:else if name === 'arrow-right'}
		<path d="M5 12h14M13 6l6 6-6 6" />
	{:else if name === 'alert' || name === 'warning'}
		<path d="M12 3 2.7 19h18.6z" /><path d="M12 9v4M12 17h.01" />
	{:else if name === 'building'}
		<path d="M4 21V4h11v17M15 9h5v12M8 8h3M8 12h3M8 16h3M18 13h.01M18 17h.01M2 21h20" />
	{:else if name === 'location'}
		<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" />
	{:else if name === 'machine'}
		<rect x="5" y="2.5" width="14" height="19" rx="2" /><path d="M8 6h8v7H8zM8 17h4M16 17h.01" />
	{:else if name === 'inventory'}
		<path d="M4 7h16v14H4zM2.5 3h19v4h-19zM9 11h6" />
	{:else if name === 'refill'}
		<path d="M20 7h-7V0M4 17h7v7" /><path d="M20.5 13A9 9 0 0 1 6 19M3.5 11A9 9 0 0 1 18 5" />
	{:else if name === 'products'}
		<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
	{:else if name === 'employees'}
		<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path
			d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
		/>
	{:else if name === 'audit'}
		<path d="M9 4h6l1 2h3v15H5V6h3z" /><path d="M9 11h6M9 15h6M9 19h4" />
	{:else if name === 'trend'}
		<path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" />
	{:else if name === 'cash'}
		<rect x="2" y="5" width="20" height="14" rx="2" /><circle cx="12" cy="12" r="3" /><path
			d="M6 9H5v1M18 15h1v-1"
		/>
	{:else if name === 'clipboard'}
		<rect x="5" y="4" width="14" height="17" rx="2" /><path
			d="M9 4a3 3 0 0 1 6 0v2H9zM9 12h6M9 16h4"
		/>
	{:else if name === 'clock'}
		<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
	{:else if name === 'calendar'}
		<rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
	{:else if name === 'search'}
		<circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
	{:else if name === 'plus'}
		<path d="M12 5v14M5 12h14" />
	{:else if name === 'menu'}
		<path d="M4 7h16M4 12h16M4 17h16" />
	{:else if name === 'close'}
		<path d="m6 6 12 12M18 6 6 18" />
	{:else if name === 'chevron-down'}
		<path d="m7 10 5 5 5-5" />
	{:else if name === 'chevron-right'}
		<path d="m9 6 6 6-6 6" />
	{:else if name === 'more'}
		<circle cx="5" cy="12" r="1" fill="currentColor" /><circle
			cx="12"
			cy="12"
			r="1"
			fill="currentColor"
		/><circle cx="19" cy="12" r="1" fill="currentColor" />
	{:else if name === 'settings'}
		<circle cx="12" cy="12" r="3" /><path
			d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"
		/>
	{:else if name === 'sign-out'}
		<path d="M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
	{:else if name === 'spark'}
		<path
			d="m12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8zM5 15l.7 2.3L8 18l-2.3.7L5 21l-.7-2.3L2 18l2.3-.7z"
		/>
	{/if}
</svg>
