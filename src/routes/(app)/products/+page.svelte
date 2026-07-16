<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatMoney } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type ProductEditor = {
		id: string;
		sku: string;
		name: string;
		category: string;
		purchasePrice: string;
		salePrice: string;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let query = $state('');
	let category = $state('all');
	let editor = $state<ProductEditor | null>(null);
	const categories = $derived([...new Set(data.products.map((item) => item.category))].sort());
	const filtered = $derived(
		data.products.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(category === 'all' || item.category === category) &&
				(!search ||
					item.name.toLowerCase().includes(search) ||
					item.sku.toLowerCase().includes(search))
			);
		})
	);

	function addProduct() {
		editor = {
			id: '',
			sku: '',
			name: '',
			category: 'Snacks',
			purchasePrice: '0.00',
			salePrice: '0.00'
		};
	}

	function editProduct(item: (typeof data.products)[number]) {
		editor = {
			id: item.id,
			sku: item.sku,
			name: item.name,
			category: item.category,
			purchasePrice: (item.purchasePriceMinor / 100).toFixed(2),
			salePrice: (item.defaultSalePriceMinor / 100).toFixed(2)
		};
	}
</script>

<svelte:head><title>Products & margins · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Catalogue</p>
			<h1>Products & margins</h1>
			<p>Current purchase and selling prices. Completed visits keep their own price snapshots.</p>
		</div>
		<div class="page-header__actions">
			<button class="button button--primary" type="button" onclick={addProduct}>
				<Icon name="plus" size={16} /> Add product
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

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} />
			<input bind:value={query} aria-label="Search products" placeholder="Search product or SKU…" />
		</div>
		<div class="toolbar__group">
			<select class="filter-select" bind:value={category} aria-label="Filter by category">
				<option value="all">All categories</option>
				{#each categories as item (item)}<option value={item}>{item}</option>{/each}
			</select>
		</div>
	</div>

	<section class="panel">
		<div class="panel__body panel__body--flush">
			{#if filtered.length}
				<div class="table-wrap">
					<table class="data-table">
						<thead>
							<tr>
								<th>Product</th>
								<th>Category</th>
								<th>Purchase</th>
								<th>Selling</th>
								<th>Unit margin</th>
								<th>Stock footprint</th>
								<th></th>
							</tr>
						</thead>
						<tbody>
							{#each filtered as item (item.id)}
								<tr>
									<td>
										<span class="cell-primary">{item.name}</span>
										<span class="cell-secondary">{item.sku}</span>
									</td>
									<td>
										<StatusBadge label={item.category} tone="neutral" dot={false} />
										{#if item.archivedAt}<span class="cell-secondary">Archived</span>{/if}
									</td>
									<td class="cell-number"
										>{formatMoney(item.purchasePriceMinor, data.settings.currencyCode)}</td
									>
									<td class="cell-number"
										>{formatMoney(item.defaultSalePriceMinor, data.settings.currencyCode)}</td
									>
									<td>
										<span
											class="cell-primary"
											style:color={item.marginMinor < 0 ? 'var(--red)' : 'var(--forest-2)'}
										>
											{formatMoney(item.marginMinor, data.settings.currencyCode)}
										</span>
										<span class="cell-secondary">{item.marginPercent}% of selling price</span>
									</td>
									<td>
										<span class="cell-primary"
											>{item.slotCount} machine slot{item.slotCount === 1 ? '' : 's'}</span
										>
										<span class="cell-secondary"
											>{item.reserve} reserve · {item.dispensed} inferred sold</span
										>
									</td>
									<td class="cell-actions">
										<button
											class="icon-button"
											type="button"
											aria-label="Edit {item.name}"
											onclick={() => editProduct(item)}
										>
											<Icon name="settings" size={15} />
										</button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<div class="empty-state">
					<span class="empty-state__icon"><Icon name="products" /></span>
					<h3>No matching products</h3>
					<p>Add the first product or change your filters.</p>
					<button class="button button--primary" type="button" onclick={addProduct}
						>Add product</button
					>
				</div>
			{/if}
		</div>
	</section>
</main>

{#if editor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="product-dialog-title">
			<form method="POST" action="?/save">
				<header class="modal__header">
					<h2 id="product-dialog-title">{editor.id ? 'Edit product' : 'Add product'}</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (editor = null)}
					>
						<Icon name="close" size={17} />
					</button>
				</header>
				<div class="modal__body">
					<input type="hidden" name="id" value={editor.id} />
					<div class="form-grid">
						<label>
							<span>SKU</span>
							<input name="sku" bind:value={editor.sku} placeholder="SN-CHIPS-S" required />
						</label>
						<label>
							<span>Category</span>
							<input name="category" bind:value={editor.category} list="categories" required />
							<datalist id="categories"
								>{#each categories as item (item)}<option value={item}></option>{/each}</datalist
							>
						</label>
						<label class="form-field--wide">
							<span>Product name</span>
							<input name="name" bind:value={editor.name} placeholder="Sea Salt Chips" required />
						</label>
						<label>
							<span>Purchase price ({data.settings.currencyCode})</span>
							<input
								name="purchasePrice"
								bind:value={editor.purchasePrice}
								inputmode="decimal"
								pattern="[0-9]+([.,][0-9][0-9]?)?"
								required
							/>
							<small>What the business pays per unit</small>
						</label>
						<label>
							<span>Selling price ({data.settings.currencyCode})</span>
							<input
								name="salePrice"
								bind:value={editor.salePrice}
								inputmode="decimal"
								pattern="[0-9]+([.,][0-9][0-9]?)?"
								required
							/>
							<small>Default customer price per unit</small>
						</label>
						<div class="notice form-field--wide">
							<Icon name="clipboard" size={17} />
							<div>
								Price changes apply going forward. Past service visits keep the prices captured when
								they were completed.
							</div>
						</div>
					</div>
				</div>
				<footer class="modal__footer">
					{#if editor.id}
						<button
							class="button button--danger"
							formaction="?/archive"
							name="id"
							value={editor.id}
						>
							{data.products.find((item) => item.id === editor?.id)?.archivedAt
								? 'Restore'
								: 'Archive'}
						</button>
					{/if}
					<button class="button button--secondary" type="button" onclick={() => (editor = null)}
						>Cancel</button
					>
					<button class="button button--primary"
						>{editor.id ? 'Save changes' : 'Create product'}</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}
