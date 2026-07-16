<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { calculateServiceLine } from '$lib/domain/refill';
	import { formatMoney, relativeTime } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type Entry = {
		slotId: string;
		productId: string;
		remaining: number | undefined;
		removed: number;
		refill: number;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	function initialEntries(): Entry[] {
		return data.slots.map((slot) => ({
			slotId: slot.id,
			productId: slot.productId,
			remaining: undefined,
			removed: 0,
			refill: 0
		}));
	}
	let entries = $state<Entry[]>(initialEntries());

	function resultFor(entry: Entry) {
		const slot = data.slots.find((item) => item.id === entry.slotId);
		if (!slot || entry.remaining === undefined || !Number.isInteger(entry.remaining)) return null;
		try {
			return calculateServiceLine({
				previousVerifiedQuantity: slot.lastVerifiedQuantity,
				sellableRemainingQuantity: entry.remaining,
				removedQuantity: entry.removed,
				refillQuantity: entry.refill,
				capacity: slot.capacity,
				purchasePriceMinor: slot.purchasePriceMinor,
				salePriceMinor: slot.salePriceMinor
			});
		} catch {
			return null;
		}
	}

	function fillToTarget(entry: Entry) {
		const slot = data.slots.find((item) => item.id === entry.slotId);
		if (!slot || entry.remaining === undefined) return;
		entry.refill = Math.max(0, slot.targetQuantity - entry.remaining);
	}

	function productRefill(productId: string) {
		return entries
			.filter((entry) => entry.productId === productId)
			.reduce((sum, entry) => sum + (Number(entry.refill) || 0), 0);
	}

	const validResults = $derived(
		entries
			.map((entry) => ({ entry, result: resultFor(entry) }))
			.filter(
				(item): item is { entry: Entry; result: NonNullable<ReturnType<typeof resultFor>> } =>
					item.result !== null
			)
	);
	const totals = $derived(
		validResults.reduce(
			(accumulator, item) => ({
				refilled: accumulator.refilled + item.entry.refill,
				removed: accumulator.removed + item.entry.removed,
				dispensed: accumulator.dispensed + item.result.inferredDispensedQuantity,
				resulting: accumulator.resulting + item.result.resultingQuantity,
				revenue: accumulator.revenue + item.result.estimatedRevenueMinor,
				cost: accumulator.cost + item.result.estimatedCostMinor,
				profit: accumulator.profit + item.result.estimatedGrossProfitMinor
			}),
			{ refilled: 0, removed: 0, dispensed: 0, resulting: 0, revenue: 0, cost: 0, profit: 0 }
		)
	);
	const hasCorrections = $derived(validResults.some((item) => item.result.requiresCountCorrection));
	const shortages = $derived(
		data.slots
			.filter(
				(slot, index, all) => all.findIndex((item) => item.productId === slot.productId) === index
			)
			.map((slot) => ({
				name: slot.productName,
				requested: productRefill(slot.productId),
				available: slot.reserveQuantity
			}))
			.filter((item) => item.requested > item.available)
	);
</script>

<svelte:head><title>Service {data.machine.name} · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<nav class="breadcrumb" aria-label="Breadcrumb">
		<a href="/machines">Machines</a><Icon name="chevron-right" size={12} />
		<a href={`/machines/${data.machine.id}`}>{data.machine.assetCode}</a>
		<Icon name="chevron-right" size={12} /><span>Service visit</span>
	</nav>
	<header class="page-header">
		<div>
			<p class="eyebrow">Physical inspection</p>
			<h1>Service {data.machine.name}</h1>
			<p>{data.machine.locationName} · {data.machine.address}</p>
		</div>
		<div class="page-header__actions">
			<a class="button button--secondary" href={`/machines/${data.machine.id}`}>Cancel visit</a>
		</div>
	</header>

	{#if form && 'message' in form && form.message}
		<div class="form-alert" style="margin-bottom:16px">
			<Icon name="alert" size={17} />
			{form.message}
		</div>
	{/if}

	<div class="notice notice--warning" style="margin-bottom:18px">
		<Icon name="clipboard" size={18} />
		<div>
			<strong>Count what is physically in front of you</strong>The previous quantity is context
			only. Enter sellable units remaining, units removed, and units transferred from this
			location's reserve. Nothing here comes from the machine automatically.
		</div>
	</div>

	{#if !data.slots.length}
		<section class="panel">
			<div class="empty-state">
				<span class="empty-state__icon"><Icon name="inventory" /></span>
				<h3>No slots configured</h3>
				<p>Configure the machine's physical product positions before starting a service visit.</p>
				<a class="button button--primary" href={`/machines/${data.machine.id}`}>Configure slots</a>
			</div>
		</section>
	{:else}
		<form method="POST" use:enhance>
			<input type="hidden" name="idempotencyKey" value={data.idempotencyKey} />
			<input type="hidden" name="snapshotToken" value={data.snapshotToken} />
			<div class="content-grid">
				<div class="content-stack">
					<section class="panel">
						<header class="panel__header">
							<div>
								<h2>1. Count and refill each slot</h2>
								<p>
									{data.slots.length} active positions · previous counts are {relativeTime(
										data.machine.lastVerifiedAt,
										data.settings.timezone
									)}
								</p>
							</div>
						</header>
						<div class="panel__body">
							<div class="refill-lines">
								{#each data.slots as slot, index (slot.id)}
									{@const entry = entries[index]}
									{@const result = resultFor(entry)}
									<article class="refill-line">
										<div class="refill-line__product">
											<div style="display:flex;align-items:center;gap:8px">
												<StatusBadge label={slot.code} tone="neutral" dot={false} />
												<strong>{slot.productName}</strong>
											</div>
											<span
												>{slot.sku} · previous verified {slot.lastVerifiedQuantity} / {slot.capacity}</span
											>
											<span
												>Location reserve: {slot.reserveQuantity} · target: {slot.targetQuantity}</span
											>
										</div>
										<label>
											<span>Sellable remaining</span>
											<input
												name={`remaining:${slot.id}`}
												type="number"
												min="0"
												max={slot.capacity}
												step="1"
												bind:value={entry.remaining}
												placeholder="Count"
												required
											/>
										</label>
										<label>
											<span>Removed</span>
											<input
												name={`removed:${slot.id}`}
												type="number"
												min="0"
												max={slot.capacity}
												step="1"
												bind:value={entry.removed}
												required
											/>
											<small>Damaged / expired</small>
										</label>
										<label>
											<span>Added from reserve</span>
											<input
												name={`refill:${slot.id}`}
												type="number"
												min="0"
												max={slot.capacity}
												step="1"
												bind:value={entry.refill}
												required
											/>
											<button
												class="panel-link"
												type="button"
												style="border:0;background:none;padding:2px 0;text-align:left"
												onclick={() => fillToTarget(entry)}
												disabled={entry.remaining === undefined}>Fill to target</button
											>
										</label>
										{#if result}
											<div class="refill-line__result">
												<span>Result: <strong>{result.resultingQuantity}</strong> in slot</span>
												<span>{result.inferredDispensedQuantity} inferred dispensed</span>
												{#if result.requiresCountCorrection}<StatusBadge
														label="Count correction"
														tone="warning"
													/>{/if}
											</div>
										{/if}
									</article>
								{/each}
							</div>
						</div>
					</section>

					<section class="panel">
						<header class="panel__header">
							<div>
								<h2>2. Inspect and collect</h2>
								<p>Record exact observations separately from sales estimates</p>
							</div>
						</header>
						<div class="panel__body">
							<div class="form-grid">
								<label
									><span>Observed condition</span><select
										name="conditionAfter"
										value={data.machine.condition}
										><option value="operational">Operational</option><option
											value="service_required">Service required</option
										><option value="out_of_order">Out of order</option><option value="retired"
											>Retired</option
										></select
									></label
								>
								<label
									><span>Cash collected ({data.settings.currencyCode})</span><input
										name="cashCollected"
										inputmode="decimal"
										pattern="[0-9]+([.,][0-9][0-9]?)?"
										placeholder="Optional exact amount"
									/><small>Employee-entered evidence, not proof of product sales</small></label
								>
								<label
									><span>Mechanical counter before</span><input
										name="counterReadingBefore"
										type="number"
										min="0"
										step="1"
										placeholder="Optional"
									/></label
								>
								<label
									><span>Mechanical counter after</span><input
										name="counterReadingAfter"
										type="number"
										min="0"
										step="1"
										placeholder="Optional"
									/></label
								>
								<label class="form-field--wide"
									><span>Visit notes</span><textarea
										name="notes"
										placeholder="Access problems, cleaning, cash variance, observations…"
									></textarea></label
								>
							</div>
						</div>
					</section>

					<section class="panel">
						<header class="panel__header">
							<div>
								<h2>3. Optional issue report</h2>
								<p>Create an open fault during this visit</p>
							</div>
						</header>
						<div class="panel__body">
							<div class="form-grid">
								<label
									><span>Severity</span><select name="issueSeverity"
										><option value="low">Low</option><option value="medium" selected>Medium</option
										><option value="high">High</option><option value="critical">Critical</option
										></select
									></label
								>
								<label class="form-field--wide"
									><span>Issue description</span><textarea
										name="issueDescription"
										placeholder="Leave blank if no new problem was found"></textarea></label
								>
							</div>
						</div>
					</section>
				</div>

				<aside class="content-stack">
					<section class="panel service-summary">
						<header class="panel__header">
							<div>
								<h2>Visit review</h2>
								<p>Updates when all counts are entered</p>
							</div>
						</header>
						<div class="panel__body">
							<div class="stat-pair">
								<span>Slots counted</span><strong
									>{validResults.length} / {data.slots.length}</strong
								>
							</div>
							<div class="stat-pair">
								<span>Units added</span><strong>{totals.refilled}</strong>
							</div>
							<div class="stat-pair">
								<span>Units removed</span><strong>{totals.removed}</strong>
							</div>
							<div class="stat-pair">
								<span>Inferred dispensed</span><strong>{totals.dispensed}</strong>
							</div>
							<div class="stat-pair">
								<span>Resulting machine stock</span><strong>{totals.resulting}</strong>
							</div>
							<hr class="section-divider" />
							<div class="stat-pair">
								<span>Estimated revenue</span><strong
									>{formatMoney(totals.revenue, data.settings.currencyCode)}</strong
								>
							</div>
							<div class="stat-pair">
								<span>Estimated purchase cost</span><strong
									>{formatMoney(totals.cost, data.settings.currencyCode)}</strong
								>
							</div>
							<div class="stat-pair">
								<span>Estimated gross profit</span><strong style="color:var(--forest-2)"
									>{formatMoney(totals.profit, data.settings.currencyCode)}</strong
								>
							</div>
						</div>
					</section>

					{#if shortages.length}
						<div class="notice notice--warning">
							<Icon name="warning" size={18} />
							<div>
								<strong>Reserve shortfall</strong>{#each shortages as item (item.name)}<div>
										{item.name}: {item.requested} requested, {item.available} available
									</div>{/each}
							</div>
						</div>
					{/if}

					{#if hasCorrections}
						<div class="notice notice--warning">
							<Icon name="alert" size={18} />
							<div>
								<strong>Higher-than-expected physical count</strong>At least one slot contains more
								stock than its previous snapshot can explain. This will be saved as an audited count
								correction.<label
									style="display:flex;grid-auto-flow:column;justify-content:start;align-items:center;gap:8px;margin-top:10px"
									><input
										name="confirmCorrections"
										value="yes"
										type="checkbox"
										style="width:16px;height:16px"
										required
									/> Confirm correction</label
								>
							</div>
						</div>
					{/if}

					<div class="notice">
						<Icon name="employees" size={18} />
						<div>
							<strong>Performed by {data.user.name}</strong>Your account and the server completion
							time will be stored on the visit, movements, counts and audit events.
						</div>
					</div>

					<button
						class="button button--primary button--wide"
						disabled={validResults.length !== data.slots.length || shortages.length > 0}
					>
						<Icon name="check" size={17} /> Complete visit
					</button>
					<p
						style="margin:-6px 6px 0;color:var(--subtle);font-size:.65rem;line-height:1.45;text-align:center"
					>
						Submission is atomic: if any reserve transfer is invalid, no visit or stock change is
						saved.
					</p>
				</aside>
			</div>
		</form>
	{/if}
</main>
