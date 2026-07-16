<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { relativeTime, titleCase } from '$lib/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let query = $state('');
	let locationFilter = $state('all');
	let urgentOnly = $state(false);
	const locations = $derived(
		[
			...new Map(
				data.machines.map((item) => [
					item.locationId,
					{ id: item.locationId, name: item.locationName, city: item.cityName }
				])
			).values()
		].sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name))
	);
	const filtered = $derived(
		data.machines.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(locationFilter === 'all' || item.locationId === locationFilter) &&
				(!urgentOnly || item.lowSlots > 0 || item.condition !== 'operational') &&
				(!search ||
					item.name.toLowerCase().includes(search) ||
					item.assetCode.toLowerCase().includes(search) ||
					item.locationName.toLowerCase().includes(search))
			);
		})
	);
	const machinesDue = $derived(
		data.machines.filter((item) => item.lowSlots > 0 || item.condition !== 'operational').length
	);
	const recommendedUnits = $derived(data.machines.reduce((sum, item) => sum + item.recommended, 0));
	const shortfallUnits = $derived(
		data.picks.reduce((sum, item) => sum + Math.max(0, item.recommended - item.available), 0)
	);

	function conditionTone(condition: string): 'success' | 'warning' | 'danger' | 'neutral' {
		if (condition === 'operational') return 'success';
		if (condition === 'service_required') return 'warning';
		if (condition === 'out_of_order') return 'danger';
		return 'neutral';
	}
</script>

<svelte:head><title>Refill planner · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Field planning</p>
			<h1>Refill planner</h1>
			<p>
				Priorities and pick quantities based on evidence dates and historical depletion where
				available.
			</p>
		</div>
	</header>

	<section class="metric-grid">
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--amber"
					><Icon name="refill" size={19} /></span
				>
			</div>
			<p>Machines due</p>
			<strong>{machinesDue}</strong><small>Low verified/estimated stock or condition issue</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--green"
					><Icon name="package" size={19} /></span
				>
			</div>
			<p>Suggested pick</p>
			<strong>{recommendedUnits}</strong><small>Units to reach target quantities</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--plum"
					><Icon name="location" size={19} /></span
				>
			</div>
			<p>Locations</p>
			<strong>{locations.length}</strong><small>With active vending machines</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--blue"
					><Icon name="warning" size={19} /></span
				>
			</div>
			<p>Reserve shortfall</p>
			<strong>{shortfallUnits}</strong><small>Suggested units unavailable at location</small>
		</article>
	</section>

	<div class="notice notice--warning" style="margin-bottom:18px">
		<Icon name="clock" size={18} />
		<div>
			<strong>Planning estimate—not live inventory</strong>When there is enough visit history,
			quantities are forecast from observed depletion. Otherwise the planner uses the last verified
			count. Never-verified slots remain unknown and are excluded from suggested picks until their
			first physical count. The employee must physically count every slot before submitting a
			refill.
		</div>
	</div>

	<div class="content-grid">
		<div>
			<div class="toolbar">
				<div class="search-control">
					<Icon name="search" size={16} /><input
						bind:value={query}
						aria-label="Search refill plan"
						placeholder="Search machine or location…"
					/>
				</div>
				<div class="toolbar__group">
					<select class="filter-select" bind:value={locationFilter} aria-label="Filter by location"
						><option value="all">All locations</option>{#each locations as item (item.id)}<option
								value={item.id}>{item.city} · {item.name}</option
							>{/each}</select
					>
					<label
						style="display:flex;grid-auto-flow:column;align-items:center;gap:7px;padding:0 8px;font-size:.72rem"
						><input type="checkbox" bind:checked={urgentOnly} style="width:15px;height:15px" /> Due only</label
					>
				</div>
			</div>

			<div class="content-stack">
				{#each filtered as machine (machine.id)}
					<section class="panel">
						<header class="panel__header">
							<div>
								<h2>
									{machine.name}
									<span style="color:var(--subtle);font-weight:500">· {machine.assetCode}</span>
								</h2>
								<p>
									{machine.locationName} · {machine.cityName} · evidence {relativeTime(
										machine.lastVerifiedAt,
										data.settings.timezone
									)}
								</p>
							</div>
							<div style="display:flex;gap:7px;align-items:center">
								<StatusBadge
									label={titleCase(machine.condition)}
									tone={conditionTone(machine.condition)}
								/>{#if machine.shortfall}<StatusBadge
										label="Reserve shortfall"
										tone="warning"
									/>{/if}
							</div>
						</header>
						<div class="panel__body panel__body--flush">
							<div class="table-wrap">
								<table class="data-table">
									<thead
										><tr
											><th>Slot & product</th><th>Evidence</th><th>Planning quantity</th><th
												>Suggested</th
											><th>Reserve</th></tr
										></thead
									>
									<tbody>
										{#each machine.slots as slot (slot.id)}
											<tr>
												<td
													><span class="cell-primary">{slot.code} · {slot.productName}</span><span
														class="cell-secondary">{slot.sku}</span
													></td
												>
												<td
													><span class="cell-primary">{slot.verifiedQuantity} verified</span><span
														class="cell-secondary"
														>{relativeTime(slot.verifiedAt, data.settings.timezone)}</span
													></td
												>
												<td
													>{#if slot.estimatedQuantity === null}<StatusBadge
															label="Insufficient history"
															tone="neutral"
														/>{:else}<span class="cell-primary">≈ {slot.estimatedQuantity}</span
														><span class="cell-secondary"
															>{slot.predictedDays === null
																? 'No depletion rate'
																: `≈ ${slot.predictedDays.toFixed(1)} days`}</span
														>{/if}</td
												>
												<td
													><span class="cell-primary cell-number">{slot.recommended} units</span
													><span class="cell-secondary">Target {slot.target}</span></td
												>
												<td
													><span
														class="cell-primary cell-number"
														style:color={slot.locationShortfall > 0 ? 'var(--red)' : 'inherit'}
														>{slot.reserve} available</span
													>{#if slot.locationShortfall > 0}<span class="cell-secondary"
															>Short {slot.locationShortfall} across this location</span
														>{:else if slot.locationRecommended > slot.recommended}<span
															class="cell-secondary"
															>{slot.locationRecommended} requested across location</span
														>{/if}</td
												>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
						</div>
						<footer class="panel__footer">
							<span
								>{machine.lowSlots} low · {machine.openIssues} open issues · {machine.recommended} suggested
								units</span
							><a
								class="button button--primary button--small"
								href={`/machines/${machine.id}/service`}
								><Icon name="refill" size={14} /> Start visit</a
							>
						</footer>
					</section>
				{:else}
					<section class="panel">
						<div class="empty-state">
							<span class="empty-state__icon"><Icon name="check" /></span>
							<h3>No matching refill work</h3>
							<p>Change the filters or add and configure machines.</p>
						</div>
					</section>
				{/each}
			</div>
		</div>

		<aside class="content-stack">
			<section class="panel service-summary">
				<header class="panel__header">
					<div>
						<h2>Location pick list</h2>
						<p>Bring stock to the machines from local reserve</p>
					</div>
				</header>
				<div class="panel__body">
					{#if data.picks.length}
						{#each data.picks as pick, index (`${pick.locationId}:${pick.productId}`)}
							{#if index === 0 || data.picks[index - 1].locationId !== pick.locationId}<p
									class="eyebrow"
									style="margin-top:{index ? '20px' : '0'}"
								>
									{pick.cityName} · {pick.locationName}
								</p>{/if}
							<div class="stat-pair">
								<span
									>{pick.productName}<small style="display:block;color:var(--subtle)"
										>Reserve {pick.available}</small
									></span
								><strong style:color={pick.recommended > pick.available ? 'var(--red)' : 'inherit'}
									>{pick.recommended}</strong
								>
							</div>
						{/each}
					{:else}<p style="margin:0;color:var(--muted);font-size:.74rem">
							No pick quantities yet.
						</p>{/if}
				</div>
			</section>
		</aside>
	</div>
</main>
