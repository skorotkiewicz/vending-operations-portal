<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatMoney, relativeTime, titleCase } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type Editor =
		| {
				kind: 'receive';
				locationId: string;
				productId: string;
				quantity: number;
				threshold: number;
		  }
		| {
				kind: 'adjust';
				id: string;
				label: string;
				newQuantity: number;
				threshold: number;
		  };

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let tab = $state<'reserve' | 'machine'>('reserve');
	let query = $state('');
	let locationFilter = $state('all');
	let lowOnly = $state(false);
	let editor = $state<Editor | null>(null);

	const reserveFiltered = $derived(
		data.reserve.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(locationFilter === 'all' || item.locationId === locationFilter) &&
				(!lowOnly || item.isLow) &&
				(!search ||
					item.productName.toLowerCase().includes(search) ||
					item.sku.toLowerCase().includes(search) ||
					item.locationName.toLowerCase().includes(search))
			);
		})
	);
	const machineFiltered = $derived(
		data.machineStock.filter((item) => {
			const search = query.trim().toLowerCase();
			const machineLocation = data.locations.find(
				(location) => location.name === item.locationName
			);
			return (
				(locationFilter === 'all' || machineLocation?.id === locationFilter) &&
				(!lowOnly || item.isLow) &&
				(!search ||
					item.productName.toLowerCase().includes(search) ||
					item.machineName.toLowerCase().includes(search) ||
					item.assetCode.toLowerCase().includes(search))
			);
		})
	);
	const reserveUnits = $derived(data.reserve.reduce((sum, item) => sum + item.quantity, 0));
	const machineUnits = $derived(
		data.machineStock.reduce((sum, item) => sum + item.lastVerifiedQuantity, 0)
	);
	const totalValue = $derived(
		data.reserve.reduce((sum, item) => sum + item.valueMinor, 0) +
			data.machineStock.reduce((sum, item) => sum + item.valueMinor, 0)
	);

	function receive() {
		editor = {
			kind: 'receive',
			locationId: data.locations[0]?.id ?? '',
			productId: data.products[0]?.id ?? '',
			quantity: 1,
			threshold: 0
		};
	}
</script>

<svelte:head><title>Inventory · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Stock control</p>
			<h1>Inventory</h1>
			<p>Location reserve and machine stock are separated so the team knows what can be picked.</p>
		</div>
		<div class="page-header__actions">
			<button
				class="button button--primary"
				type="button"
				onclick={receive}
				disabled={!data.locations.length || !data.products.length}
			>
				<Icon name="plus" size={16} /> Receive stock
			</button>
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

	<section class="metric-grid">
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--green"
					><Icon name="building" size={19} /></span
				>
			</div>
			<p>Location reserve</p>
			<strong>{reserveUnits}</strong><small>Physically stored outside machines</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--blue"
					><Icon name="machine" size={19} /></span
				>
			</div>
			<p>Verified in machines</p>
			<strong>{machineUnits}</strong><small>At the most recent employee count</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--amber"
					><Icon name="warning" size={19} /></span
				>
			</div>
			<p>Low stock lines</p>
			<strong
				>{data.reserve.filter((item) => item.isLow).length +
					data.machineStock.filter((item) => item.isLow).length}</strong
			><small>At or below configured thresholds</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--plum"><Icon name="cash" size={19} /></span
				>
			</div>
			<p>Total stock at cost</p>
			<strong>{formatMoney(totalValue, data.settings.currencyCode)}</strong><small
				>Using current purchase prices</small
			>
		</article>
	</section>

	<div class="notice" style="margin-bottom:18px">
		<Icon name="clock" size={18} />
		<div>
			<strong>Verified snapshots</strong>Machine quantities only change when an employee completes a
			service visit. Reserve quantities change on receipts, refills, or explicit corrections.
		</div>
	</div>

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} />
			<input
				bind:value={query}
				aria-label="Search inventory"
				placeholder="Search product, location or machine…"
			/>
		</div>
		<div class="toolbar__group">
			<select class="filter-select" bind:value={locationFilter} aria-label="Filter by location">
				<option value="all">All locations</option>
				{#each data.locations as location (location.id)}<option value={location.id}
						>{location.name}</option
					>{/each}
			</select>
			<label
				style="display:flex;grid-auto-flow:column;align-items:center;gap:7px;padding:0 8px;font-size:.72rem"
			>
				<input type="checkbox" bind:checked={lowOnly} style="width:15px;height:15px" /> Low only
			</label>
		</div>
	</div>

	<section class="panel">
		<header class="panel__header">
			<div style="display:flex;gap:5px">
				<button
					class:button--primary={tab === 'reserve'}
					class:button--ghost={tab !== 'reserve'}
					class="button button--small"
					type="button"
					onclick={() => (tab = 'reserve')}>Location reserve</button
				>
				<button
					class:button--primary={tab === 'machine'}
					class:button--ghost={tab !== 'machine'}
					class="button button--small"
					type="button"
					onclick={() => (tab = 'machine')}>Machine stock</button
				>
			</div>
			<span class="cell-secondary"
				>{tab === 'reserve' ? reserveFiltered.length : machineFiltered.length} lines</span
			>
		</header>
		<div class="panel__body panel__body--flush">
			{#if tab === 'reserve'}
				<div class="table-wrap">
					<table class="data-table">
						<thead
							><tr
								><th>Location</th><th>Product</th><th>Verified quantity</th><th>Threshold</th><th
									>Stock at cost</th
								><th>Evidence</th><th></th></tr
							></thead
						>
						<tbody>
							{#each reserveFiltered as item (item.id)}
								<tr>
									<td
										><span class="cell-primary">{item.locationName}</span><span
											class="cell-secondary">{item.cityName}</span
										></td
									>
									<td
										><span class="cell-primary">{item.productName}</span><span
											class="cell-secondary">{item.sku}</span
										></td
									>
									<td
										><span class="cell-primary cell-number">{item.quantity} units</span
										>{#if item.isLow}<span class="cell-secondary" style="color:var(--amber)"
												>Refill reserve</span
											>{/if}</td
									>
									<td class="cell-number">{item.refillThreshold}</td>
									<td class="cell-number"
										>{formatMoney(item.valueMinor, data.settings.currencyCode)}</td
									>
									<td
										><span class="cell-primary"
											>{relativeTime(item.lastVerifiedAt, data.settings.timezone)}</span
										><span class="cell-secondary"
											>{item.verifiedBy ?? 'Imported / not attributed'}</span
										></td
									>
									<td class="cell-actions"
										><button
											class="button button--secondary button--small"
											type="button"
											onclick={() =>
												(editor = {
													kind: 'adjust',
													id: item.id,
													label: `${item.productName} at ${item.locationName}`,
													newQuantity: item.quantity,
													threshold: item.refillThreshold
												})}>Verify / adjust</button
										></td
									>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<div class="table-wrap">
					<table class="data-table">
						<thead
							><tr
								><th>Machine</th><th>Slot & product</th><th>Verified quantity</th><th>Target</th><th
									>Stock at cost</th
								><th>Evidence</th><th></th></tr
							></thead
						>
						<tbody>
							{#each machineFiltered as item (item.id)}
								<tr>
									<td
										><a class="cell-primary" href={`/machines/${item.machineId}`}
											>{item.machineName}</a
										><span class="cell-secondary">{item.locationName} · {item.assetCode}</span></td
									>
									<td
										><span class="cell-primary">{item.code} · {item.productName}</span><span
											class="cell-secondary">{item.sku}</span
										></td
									>
									<td
										><span class="cell-primary cell-number">{item.lastVerifiedQuantity} units</span
										>{#if item.isLow}<StatusBadge label="Low" tone="warning" />{/if}</td
									>
									<td class="cell-number">{item.targetQuantity} / {item.capacity}</td>
									<td class="cell-number"
										>{formatMoney(item.valueMinor, data.settings.currencyCode)}</td
									>
									<td
										><span class="cell-primary"
											>{relativeTime(item.lastVerifiedAt, data.settings.timezone)}</span
										><span class="cell-secondary"
											>{item.verifiedBy ?? 'Imported / not attributed'}</span
										></td
									>
									<td class="cell-actions"
										><a
											class="button button--primary button--small"
											href={`/machines/${item.machineId}/service`}>Service</a
										></td
									>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
	</section>

	<section class="panel" style="margin-top:18px">
		<header class="panel__header">
			<div>
				<h2>Recent inventory movements</h2>
				<p>Receipts, corrections, refills and removals</p>
			</div>
		</header>
		<div class="panel__body">
			{#if data.movements.length}
				<ul class="activity-list">
					{#each data.movements.slice(0, 8) as movement (movement.id)}
						<li class="activity-item">
							<span class="activity-item__icon"><Icon name="inventory" size={15} /></span>
							<p>
								<strong>{movement.actorNameSnapshot}</strong> recorded {titleCase(
									movement.type
								).toLowerCase()} of
								<strong
									>{movement.quantityDelta > 0 ? '+' : ''}{movement.quantityDelta}
									{movement.productName}</strong
								>{#if movement.locationName}
									at {movement.locationName}{/if}{#if movement.machineName}
									/ {movement.machineName}{/if}<span class="cell-secondary">{movement.reason}</span>
							</p>
							<small>{relativeTime(movement.createdAt, data.settings.timezone)}</small>
						</li>
					{/each}
				</ul>
			{:else}<p style="margin:0;color:var(--muted);font-size:.75rem">
					No inventory movements yet.
				</p>{/if}
		</div>
	</section>
</main>

{#if editor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title">
			<form method="POST" action={editor.kind === 'receive' ? '?/receive' : '?/adjust'}>
				<header class="modal__header">
					<h2 id="inventory-dialog-title">
						{editor.kind === 'receive' ? 'Receive location stock' : 'Verify reserve stock'}
					</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (editor = null)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					{#if editor.kind === 'receive'}
						<div class="form-grid">
							<label
								><span>Location</span><select name="locationId" bind:value={editor.locationId}
									>{#each data.locations as location (location.id)}<option value={location.id}
											>{location.cityName} · {location.name}</option
										>{/each}</select
								></label
							>
							<label
								><span>Product</span><select name="productId" bind:value={editor.productId}
									>{#each data.products as product (product.id)}<option value={product.id}
											>{product.name} · {product.sku}</option
										>{/each}</select
								></label
							>
							<label
								><span>Quantity received</span><input
									name="quantity"
									type="number"
									min="1"
									step="1"
									bind:value={editor.quantity}
									required
								/></label
							>
							<label
								><span>Low-stock threshold</span><input
									name="threshold"
									type="number"
									min="0"
									step="1"
									bind:value={editor.threshold}
									required
								/></label
							>
							<label class="form-field--wide"
								><span>Reference or note</span><input
									name="reference"
									placeholder="Supplier delivery, invoice, transfer…"
								/></label
							>
						</div>
					{:else}
						<input type="hidden" name="id" value={editor.id} />
						<p style="font-size:.78rem;color:var(--muted);margin-bottom:18px">{editor.label}</p>
						<div class="form-grid">
							<label
								><span>Physically verified quantity</span><input
									name="newQuantity"
									type="number"
									min="0"
									step="1"
									bind:value={editor.newQuantity}
									required
								/></label
							>
							<label
								><span>Low-stock threshold</span><input
									name="threshold"
									type="number"
									min="0"
									step="1"
									bind:value={editor.threshold}
									required
								/></label
							>
							<label class="form-field--wide"
								><span>Correction reason</span><textarea
									name="reason"
									placeholder="Why the count or threshold changed"
									required></textarea><small
									>This reason and your account will be saved in the audit history.</small
								></label
							>
						</div>
					{/if}
				</div>
				<footer class="modal__footer">
					<button class="button button--secondary" type="button" onclick={() => (editor = null)}
						>Cancel</button
					>
					<button class="button button--primary"
						>{editor.kind === 'receive' ? 'Receive stock' : 'Save verified count'}</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}
