<script lang="ts">
	import Icon, { type IconName } from './Icon.svelte';

	let {
		label,
		value,
		detail,
		icon,
		tone = 'green',
		trend
	}: {
		label: string;
		value: string;
		detail: string;
		icon: IconName;
		tone?: 'green' | 'amber' | 'blue' | 'plum';
		trend?: string;
	} = $props();
</script>

<article class="metric-card">
	<div class="metric-card__top">
		<span class="metric-card__icon metric-card__icon--{tone}"><Icon name={icon} size={19} /></span>
		{#if trend}<span class="metric-card__trend"><Icon name="trend" size={13} />{trend}</span>{/if}
	</div>
	<p>{label}</p>
	<strong>{value}</strong>
	<small>{detail}</small>
</article>
