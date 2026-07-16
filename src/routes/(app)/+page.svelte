<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import MetricCard from '$lib/components/MetricCard.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatMoney, relativeTime, titleCase } from '$lib/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const currency = $derived(data.settings.currencyCode);

	function conditionTone(condition: string): 'success' | 'warning' | 'danger' | 'neutral' {
		if (condition === 'operational') return 'success';
		if (condition === 'service_required') return 'warning';
		if (condition === 'out_of_order') return 'danger';
		return 'neutral';
	}
</script>

<svelte:head><title>Overview · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Operations overview</p>
			<h1>Good day, {data.user.name.split(' ')[0]}.</h1>
			<p>Priorities based on the latest employee-verified counts.</p>
		</div>
		<div class="page-header__actions">
			<a class="button button--secondary" href="/inventory">
				<Icon name="inventory" size={16} /> Update reserve
			</a>
			<a class="button button--primary" href="/refills">
				<Icon name="refill" size={16} /> Plan a refill
			</a>
		</div>
	</header>

	<section class="metric-grid" aria-label="Key metrics">
		<MetricCard
			label="Estimated gross profit"
			value={formatMoney(data.metrics.estimatedProfit, currency)}
			detail="From verified service visits"
			icon="trend"
			tone="green"
		/>
		<MetricCard
			label="Recorded cash"
			value={formatMoney(data.metrics.cashCollected, currency)}
			detail={`${formatMoney(data.metrics.cashVariance, currency)} vs estimated sales`}
			icon="cash"
			tone="blue"
		/>
		<MetricCard
			label="Stock at cost"
			value={formatMoney(data.metrics.stockValue, currency)}
			detail="Machine + location reserve snapshots"
			icon="inventory"
			tone="plum"
		/>
		<MetricCard
			label="Needs attention"
			value={String(data.attentionCount)}
			detail={`${data.metrics.openIssueCount} open issues · ${data.metrics.lowReserveCount} low reserve lines`}
			icon="alert"
			tone="amber"
		/>
	</section>

	<div class="notice">
		<Icon name="clock" size={18} />
		<div>
			<strong>No live machine connection</strong>
			Quantities and sales are operational estimates from the last physical count. Each new service visit
			replaces the snapshot with a verified count.
		</div>
	</div>

	<div class="content-grid" style="margin-top: 18px">
		<section class="panel">
			<header class="panel__header">
				<div>
					<h2>Machine priorities</h2>
					<p>Lowest stock and non-operational machines first</p>
				</div>
				<a class="panel-link" href="/machines">All machines <Icon name="arrow-right" size={13} /></a
				>
			</header>
			<div class="panel__body panel__body--flush">
				{#if data.machineSummaries.length}
					<div class="table-wrap">
						<table class="data-table">
							<thead>
								<tr>
									<th>Machine</th>
									<th>Status</th>
									<th>Verified stock</th>
									<th>Last refill</th>
									<th></th>
								</tr>
							</thead>
							<tbody>
								{#each data.machineSummaries as machine (machine.id)}
									<tr>
										<td>
											<span class="cell-primary">{machine.name}</span>
											<span class="cell-secondary">{machine.locationName} · {machine.cityName}</span
											>
										</td>
										<td>
											<StatusBadge
												label={titleCase(machine.condition)}
												tone={conditionTone(machine.condition)}
											/>
										</td>
										<td style="min-width: 150px">
											<div style="display:flex;justify-content:space-between;margin-bottom:6px">
												<span class="cell-number">{machine.current}/{machine.target}</span>
												<span class="cell-secondary" style="margin:0">{machine.fillPercent}%</span>
											</div>
											<div
												class:progress--danger={machine.fillPercent <= 25}
												class:progress--warning={machine.fillPercent > 25 &&
													machine.fillPercent <= 55}
												class="progress"
											>
												<span style:width={`${machine.fillPercent}%`}></span>
											</div>
										</td>
										<td>
											<span class="cell-primary"
												>{relativeTime(machine.lastRefilledAt, data.settings.timezone)}</span
											>
											{#if machine.lastRefilledBy}<span class="cell-secondary"
													>by {machine.lastRefilledBy}</span
												>{/if}
											{#if machine.lowSlots}
												<span class="cell-secondary"
													>{machine.lowSlots} low slot{machine.lowSlots === 1 ? '' : 's'}</span
												>
											{/if}
										</td>
										<td class="cell-actions">
											<a
												class="button button--ghost button--small"
												href={`/machines/${machine.id}`}
											>
												Open <Icon name="chevron-right" size={13} />
											</a>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<div class="empty-state">
						<span class="empty-state__icon"><Icon name="machine" /></span>
						<h3>No machines yet</h3>
						<p>Add your first location and machine to start planning service visits.</p>
						<a class="button button--primary" href="/locations">Add a location</a>
					</div>
				{/if}
			</div>
		</section>

		<div class="content-stack">
			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Network</h2>
						<p>Current operating footprint</p>
					</div>
				</header>
				<div class="panel__body">
					<div class="stat-pair">
						<span>Physical locations</span><strong>{data.metrics.locationCount}</strong>
					</div>
					<div class="stat-pair">
						<span>Operational machines</span>
						<strong>{data.metrics.operationalCount} / {data.metrics.machineCount}</strong>
					</div>
					<div class="stat-pair">
						<span>Open maintenance issues</span><strong>{data.metrics.openIssueCount}</strong>
					</div>
					<div class="stat-pair">
						<span>Estimated revenue</span><strong
							>{formatMoney(data.metrics.estimatedRevenue, currency)}</strong
						>
					</div>
					<div class="stat-pair">
						<span>Cash variance</span><strong
							>{formatMoney(data.metrics.cashVariance, currency)}</strong
						>
					</div>
				</div>
			</section>

			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Recent activity</h2>
						<p>Who changed what</p>
					</div>
					<a class="panel-link" href="/audit">Audit log</a>
				</header>
				<div class="panel__body">
					{#if data.recentActivity.length}
						<ul class="activity-list">
							{#each data.recentActivity.slice(0, 5) as activity (activity.id)}
								<li class="activity-item">
									<span class="activity-item__icon"><Icon name="audit" size={15} /></span>
									<p>
										<strong>{activity.actorNameSnapshot}</strong>
										{activity.summary.toLowerCase()}
									</p>
									<small>{relativeTime(activity.occurredAt, data.settings.timezone)}</small>
								</li>
							{/each}
						</ul>
					{:else}
						<p style="margin:0;color:var(--muted);font-size:.75rem">No recorded changes yet.</p>
					{/if}
				</div>
			</section>
		</div>
	</div>
</main>
