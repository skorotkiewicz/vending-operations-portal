<script lang="ts">
	let {
		label,
		tone = 'neutral',
		dot = true
	}: {
		label: string;
		tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
		dot?: boolean;
	} = $props();
</script>

<span class="status-badge status-badge--{tone}">
	{#if dot}<span class="status-badge__dot"></span>{/if}
	{label}
</span>
