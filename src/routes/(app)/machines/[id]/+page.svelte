<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDateTime, formatMoney, relativeTime, titleCase } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type SlotEditor = {
		id: string;
		productId: string;
		code: string;
		capacity: number;
		targetQuantity: number;
		refillThreshold: number;
		salePriceOverride: string;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let slotEditor = $state<SlotEditor | null>(null);
	let issueEditor = $state(false);
	let resolveEditor = $state<{ id: string; description: string } | null>(null);
	let showArchivedSlots = $state(false);

	const visibleSlots = $derived(data.slots.filter((item) => showArchivedSlots || !item.archivedAt));
	const openIssues = $derived(data.issues.filter((item) => item.state === 'open'));
	const visitRevenue = $derived(
		data.visits.reduce((sum, item) => sum + item.estimatedRevenueMinor, 0)
	);
	const visitProfit = $derived(
		data.visits.reduce((sum, item) => sum + item.estimatedProfitMinor, 0)
	);

	function conditionTone(condition: string): 'success' | 'warning' | 'danger' | 'neutral' {
		if (condition === 'operational') return 'success';
		if (condition === 'service_required') return 'warning';
		if (condition === 'out_of_order') return 'danger';
		return 'neutral';
	}

	function issueTone(severity: string): 'warning' | 'danger' | 'info' | 'neutral' {
		if (severity === 'critical' || severity === 'high') return 'danger';
		if (severity === 'medium') return 'warning';
		if (severity === 'low') return 'info';
		return 'neutral';
	}

	function addSlot() {
		slotEditor = {
			id: '',
			productId: data.products[0]?.id ?? '',
			code: '',
			capacity: 20,
			targetQuantity: 18,
			refillThreshold: 6,
			salePriceOverride: ''
		};
	}

	function editSlot(item: (typeof data.slots)[number]) {
		slotEditor = {
			id: item.id,
			productId: item.productId,
			code: item.code,
			capacity: item.capacity,
			targetQuantity: item.targetQuantity,
			refillThreshold: item.refillThreshold,
			salePriceOverride:
				item.salePriceOverrideMinor === null ? '' : (item.salePriceOverrideMinor / 100).toFixed(2)
		};
	}
</script>

<svelte:head><title>{data.machine.name} · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<nav class="breadcrumb" aria-label="Breadcrumb">
		<a href="/machines">Machines</a><Icon name="chevron-right" size={12} /><span
			>{data.machine.assetCode}</span
		>
	</nav>
	<header class="page-header">
		<div>
			<p class="eyebrow">{data.machine.cityName} · {data.machine.locationName}</p>
			<h1>{data.machine.name}</h1>
			<p>{data.machine.assetCode} · {data.machine.positionNotes ?? data.machine.address}</p>
		</div>
		<div class="page-header__actions">
			<button class="button button--secondary" type="button" onclick={() => (issueEditor = true)}>
				<Icon name="warning" size={16} /> Report issue
			</button>
			<a class="button button--primary" href={`/machines/${data.machine.id}/service`}>
				<Icon name="refill" size={16} /> Start service visit
			</a>
		</div>
	</header>

	{#if form && 'message' in form && form.message}
		<div class="form-alert" style="margin-bottom:16px">
			<Icon name="alert" size={17} />
			{form.message}
		</div>
	{:else if form && 'success' in form && form.success}
		<div class="form-alert form-alert--success" style="margin-bottom:16px">
			<Icon name="check" size={17} />
			{form.success}
		</div>
	{/if}
	{#if data.completedVisit}
		<div class="form-alert form-alert--success" style="margin-bottom:16px">
			<Icon name="check" size={17} />
			<div>
				<strong>Service visit saved</strong>
				{data.completedVisit.performerNameSnapshot} verified {data.completedVisit.lineCount} slots, refilled
				{data.completedVisit.refilled} units, and recorded
				{data.completedVisit.dispensed} inferred dispensed units at
				{formatDateTime(data.completedVisit.completedAt, data.settings.timezone)}.
			</div>
		</div>
	{/if}

	<section class="detail-hero">
		<div class="detail-hero__identity">
			<span class="detail-hero__icon"><Icon name="machine" size={24} /></span>
			<div>
				<h2>{data.machine.manufacturer ?? 'Unspecified make'} {data.machine.model ?? ''}</h2>
				<p>{data.machine.address}</p>
			</div>
		</div>
		<div class="detail-hero__stats">
			<div>
				<span>Condition</span><StatusBadge
					label={titleCase(data.machine.condition)}
					tone={conditionTone(data.machine.condition)}
				/>
			</div>
			<div>
				<span>Verified fill</span><strong
					>{data.machine.current} / {data.machine.target} ({data.machine.fillPercent}%)</strong
				>
			</div>
			<div>
				<span>Last verified</span><strong
					>{relativeTime(data.machine.lastVerifiedAt, data.settings.timezone)}</strong
				><small
					>{data.machine.lastVerifiedBy
						? `by ${data.machine.lastVerifiedBy}`
						: 'Not attributed'}</small
				>
			</div>
			<div>
				<span>Last inspected</span><strong
					>{relativeTime(data.machine.lastInspectedAt, data.settings.timezone)}</strong
				><small
					>{data.machine.lastInspectedBy
						? `by ${data.machine.lastInspectedBy}`
						: 'Not attributed'}</small
				>
			</div>
			<div>
				<span>Last refill</span><strong
					>{relativeTime(data.machine.lastRefilledAt, data.settings.timezone)}</strong
				><small
					>{data.machine.lastRefilledBy
						? `by ${data.machine.lastRefilledBy}`
						: 'Not attributed'}</small
				>
			</div>
		</div>
	</section>

	<div class="notice" style="margin-bottom:18px">
		<Icon name="clock" size={18} />
		<div>
			<strong>Counts are physical evidence, not live data</strong>The values below were recorded
			during employee visits. Start a service visit at the machine to replace them with a new
			verified snapshot.
		</div>
	</div>

	<section class="metric-grid">
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--green"
					><Icon name="inventory" size={19} /></span
				>
			</div>
			<p>Configured slots</p>
			<strong>{data.slots.filter((item) => !item.archivedAt).length}</strong><small
				>{data.slots.filter((item) => item.isLow && !item.archivedAt).length} at or below refill threshold</small
			>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--amber"
					><Icon name="warning" size={19} /></span
				>
			</div>
			<p>Open issues</p>
			<strong>{openIssues.length}</strong><small
				>{openIssues.filter((item) => item.severity === 'critical').length} critical</small
			>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--blue"><Icon name="cash" size={19} /></span
				>
			</div>
			<p>Estimated revenue</p>
			<strong>{formatMoney(visitRevenue, data.settings.currencyCode)}</strong><small
				>From {data.visits.length} verified service visits</small
			>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--plum"
					><Icon name="trend" size={19} /></span
				>
			</div>
			<p>Estimated gross profit</p>
			<strong>{formatMoney(visitProfit, data.settings.currencyCode)}</strong><small
				>Captured price snapshots</small
			>
		</article>
	</section>

	<div class="content-grid">
		<div class="content-stack">
			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Slot planogram</h2>
						<p>Product, capacity, threshold and latest verified stock</p>
					</div>
					<div style="display:flex;gap:8px;align-items:center">
						<label
							style="display:flex;grid-auto-flow:column;align-items:center;gap:6px;font-size:.68rem"
						>
							<input
								type="checkbox"
								bind:checked={showArchivedSlots}
								style="width:14px;height:14px"
							/> Archived
						</label>
						<button
							class="button button--secondary button--small"
							type="button"
							onclick={addSlot}
							disabled={!data.products.length}><Icon name="plus" size={14} /> Add slot</button
						>
					</div>
				</header>
				<div class="panel__body panel__body--flush">
					{#if visibleSlots.length}
						<div class="table-wrap">
							<table class="data-table">
								<thead
									><tr
										><th>Slot & product</th><th>Verified</th><th>Target / capacity</th><th
											>Location reserve</th
										><th>Price / margin</th><th>Evidence</th><th></th></tr
									></thead
								>
								<tbody>
									{#each visibleSlots as slot (slot.id)}
										<tr>
											<td
												><span class="cell-primary">{slot.code} · {slot.productName}</span><span
													class="cell-secondary"
													>{slot.sku}{slot.archivedAt ? ' · Archived' : ''}</span
												></td
											>
											<td
												><span class="cell-primary cell-number"
													>{slot.lastVerifiedQuantity} units</span
												>{#if slot.isLow && !slot.archivedAt}<StatusBadge
														label="Low"
														tone="warning"
													/>{/if}</td
											>
											<td
												><span class="cell-primary cell-number"
													>{slot.targetQuantity} / {slot.capacity}</span
												><span class="cell-secondary">Refill at ≤ {slot.refillThreshold}</span></td
											>
											<td
												><span class="cell-primary cell-number">{slot.reserveQuantity} units</span
												><span class="cell-secondary"
													>{Math.max(0, slot.targetQuantity - slot.lastVerifiedQuantity)} suggested</span
												></td
											>
											<td
												><span class="cell-primary cell-number"
													>{formatMoney(slot.salePriceMinor, data.settings.currencyCode)}</span
												><span class="cell-secondary"
													>{formatMoney(slot.marginMinor, data.settings.currencyCode)} margin</span
												></td
											>
											<td
												><span class="cell-primary"
													>{relativeTime(slot.lastVerifiedAt, data.settings.timezone)}</span
												><span class="cell-secondary">{slot.verifiedBy ?? 'Not attributed'}</span
												></td
											>
											<td class="cell-actions"
												><button
													class="icon-button"
													type="button"
													aria-label="Edit slot {slot.code}"
													onclick={() => editSlot(slot)}><Icon name="settings" size={15} /></button
												></td
											>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<div class="empty-state">
							<span class="empty-state__icon"><Icon name="inventory" /></span>
							<h3>No configured slots</h3>
							<p>Add each physical selection position before completing a service visit.</p>
							{#if data.products.length}<button
									class="button button--primary"
									type="button"
									onclick={addSlot}>Add first slot</button
								>{/if}
						</div>
					{/if}
				</div>
			</section>

			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Service history</h2>
						<p>Who counted, refilled and collected cash</p>
					</div>
				</header>
				<div class="panel__body panel__body--flush">
					{#if data.visits.length}
						<div class="table-wrap">
							<table class="data-table">
								<thead
									><tr
										><th>Completed</th><th>Employee</th><th>Movement</th><th>Estimated sales</th><th
											>Cash collected</th
										><th>Condition</th></tr
									></thead
								>
								<tbody>
									{#each data.visits as visit (visit.id)}
										<tr>
											<td
												><span class="cell-primary"
													>{formatDateTime(visit.completedAt, data.settings.timezone)}</span
												><span class="cell-secondary">{visit.notes ?? 'No visit note'}</span></td
											>
											<td
												><span class="cell-primary">{visit.performerNameSnapshot}</span><span
													class="cell-secondary"
													>{visit.performerEmailSnapshot ?? 'Historical record'}</span
												></td
											>
											<td
												><span class="cell-primary">{visit.refilled} refilled</span><span
													class="cell-secondary">{visit.dispensed} inferred dispensed</span
												></td
											>
											<td
												><span class="cell-primary"
													>{formatMoney(
														visit.estimatedRevenueMinor,
														data.settings.currencyCode
													)}</span
												><span class="cell-secondary"
													>{formatMoney(visit.estimatedProfitMinor, data.settings.currencyCode)} gross
													profit</span
												></td
											>
											<td class="cell-number"
												>{visit.cashCollectedMinor === null
													? 'Not entered'
													: formatMoney(visit.cashCollectedMinor, data.settings.currencyCode)}</td
											>
											<td
												><StatusBadge
													label={titleCase(visit.conditionAfter)}
													tone={conditionTone(visit.conditionAfter)}
												/></td
											>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<div class="empty-state">
							<span class="empty-state__icon"><Icon name="clipboard" /></span>
							<h3>No service visits yet</h3>
							<p>Complete the first physical count to establish attributed stock evidence.</p>
						</div>
					{/if}
				</div>
			</section>
		</div>

		<div class="content-stack">
			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Open issues</h2>
						<p>Manually reported faults</p>
					</div>
					<button
						class="button button--ghost button--small"
						type="button"
						onclick={() => (issueEditor = true)}>Report</button
					>
				</header>
				<div class="panel__body">
					{#if openIssues.length}
						<div class="content-stack" style="gap:12px">
							{#each openIssues as issue (issue.id)}
								<article style="padding-bottom:12px;border-bottom:1px solid var(--line)">
									<div
										style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px"
									>
										<StatusBadge
											label={titleCase(issue.severity)}
											tone={issueTone(issue.severity)}
										/><small style="color:var(--subtle)"
											>{relativeTime(issue.reportedAt, data.settings.timezone)}</small
										>
									</div>
									<p style="font-size:.75rem;line-height:1.5;margin-bottom:7px">
										{issue.description}
									</p>
									<p class="cell-secondary" style="margin-bottom:9px">
										Reported by {issue.reporterNameSnapshot}
									</p>
									<button
										class="button button--secondary button--small"
										type="button"
										onclick={() =>
											(resolveEditor = { id: issue.id, description: issue.description })}
										><Icon name="check" size={13} /> Resolve</button
									>
								</article>
							{/each}
						</div>
					{:else}<div
							style="text-align:center;padding:20px 5px;color:var(--muted);font-size:.74rem"
						>
							<Icon name="check" size={23} />
							<p style="margin:8px 0 0">No open issues</p>
						</div>{/if}
				</div>
			</section>

			<section class="panel">
				<header class="panel__header">
					<div>
						<h2>Recent audit</h2>
						<p>Attributed changes to this machine</p>
					</div>
					<a class="panel-link" href={`/audit?machine=${data.machine.id}`}>All</a>
				</header>
				<div class="panel__body">
					{#if data.activity.length}<ul class="activity-list">
							{#each data.activity.slice(0, 6) as item (item.id)}<li class="activity-item">
									<span class="activity-item__icon"><Icon name="audit" size={15} /></span>
									<p><strong>{item.actorNameSnapshot}</strong> {item.summary.toLowerCase()}</p>
									<small>{relativeTime(item.occurredAt, data.settings.timezone)}</small>
								</li>{/each}
						</ul>{:else}<p style="margin:0;color:var(--muted);font-size:.74rem">
							No changes recorded.
						</p>{/if}
				</div>
			</section>
		</div>
	</div>
</main>

{#if slotEditor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="slot-dialog-title">
			<form method="POST" action="?/saveSlot">
				<header class="modal__header">
					<h2 id="slot-dialog-title">{slotEditor.id ? 'Edit slot' : 'Add slot'}</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (slotEditor = null)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<input type="hidden" name="id" value={slotEditor.id} />
					<div class="form-grid">
						<label
							><span>Slot code</span><input
								name="code"
								bind:value={slotEditor.code}
								placeholder="A1"
								required
							/></label
						>
						<label
							><span>Product</span><select name="productId" bind:value={slotEditor.productId}
								>{#each data.products as product (product.id)}<option value={product.id}
										>{product.name} · {product.sku}</option
									>{/each}</select
							></label
						>
						<label
							><span>Physical capacity</span><input
								name="capacity"
								type="number"
								min="1"
								step="1"
								bind:value={slotEditor.capacity}
								required
							/></label
						>
						<label
							><span>Target fill quantity</span><input
								name="targetQuantity"
								type="number"
								min="0"
								step="1"
								max={slotEditor.capacity}
								bind:value={slotEditor.targetQuantity}
								required
							/></label
						>
						<label
							><span>Refill threshold</span><input
								name="refillThreshold"
								type="number"
								min="0"
								step="1"
								max={slotEditor.capacity}
								bind:value={slotEditor.refillThreshold}
								required
							/></label
						>
						<label
							><span>Selling-price override</span><input
								name="salePriceOverride"
								bind:value={slotEditor.salePriceOverride}
								inputmode="decimal"
								pattern="[0-9]+([.,][0-9][0-9]?)?"
								placeholder="Use product default"
							/><small>Leave blank to use the catalogue price.</small></label
						>
					</div>
					{#if !slotEditor.id}<div class="notice" style="margin-top:17px">
							<Icon name="clipboard" size={17} />
							<div>
								New slots start with a verified quantity of zero. Establish the physical count in a
								service visit.
							</div>
						</div>{/if}
				</div>
				<footer class="modal__footer">
					{#if slotEditor.id}<button
							class="button button--danger"
							formaction="?/archiveSlot"
							name="id"
							value={slotEditor.id}
							>{data.slots.find((item) => item.id === slotEditor?.id)?.archivedAt
								? 'Restore'
								: 'Archive'}</button
						>{/if}
					<button class="button button--secondary" type="button" onclick={() => (slotEditor = null)}
						>Cancel</button
					><button class="button button--primary">{slotEditor.id ? 'Save slot' : 'Add slot'}</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}

{#if issueEditor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="issue-dialog-title">
			<form method="POST" action="?/reportIssue">
				<header class="modal__header">
					<h2 id="issue-dialog-title">Report machine issue</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (issueEditor = false)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<div class="form-grid">
						<label
							><span>Severity</span><select name="severity"
								><option value="low">Low</option><option value="medium" selected>Medium</option
								><option value="high">High</option><option value="critical">Critical</option
								></select
							></label
						><label class="form-field--wide"
							><span>What is wrong?</span><textarea
								name="description"
								placeholder="Describe what the next employee or technician needs to know"
								required></textarea></label
						>
					</div>
				</div>
				<footer class="modal__footer">
					<button
						class="button button--secondary"
						type="button"
						onclick={() => (issueEditor = false)}>Cancel</button
					><button class="button button--primary">Report issue</button>
				</footer>
			</form>
		</div>
	</div>
{/if}

{#if resolveEditor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="resolve-dialog-title">
			<form method="POST" action="?/resolveIssue">
				<header class="modal__header">
					<h2 id="resolve-dialog-title">Resolve issue</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (resolveEditor = null)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<input type="hidden" name="id" value={resolveEditor.id} />
					<p style="font-size:.76rem;color:var(--muted);line-height:1.5">
						{resolveEditor.description}
					</p>
					<label
						><span>Resolution note</span><textarea
							name="resolutionNote"
							placeholder="What was checked or repaired?"
							required></textarea><small
							>Your name and the completion time are recorded automatically.</small
						></label
					>
				</div>
				<footer class="modal__footer">
					<button
						class="button button--secondary"
						type="button"
						onclick={() => (resolveEditor = null)}>Cancel</button
					><button class="button button--primary"
						><Icon name="check" size={15} /> Mark resolved</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}
