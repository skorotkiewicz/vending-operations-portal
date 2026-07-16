<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatMoney } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type LocationEditor = {
		id: string;
		cityId: string;
		name: string;
		addressLine: string;
		postalCode: string;
		entryInstructions: string;
		notes: string;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let query = $state('');
	let cityFilter = $state('all');
	let editor = $state<LocationEditor | null>(null);

	const filtered = $derived(
		data.locations.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(cityFilter === 'all' || item.cityId === cityFilter) &&
				(!search ||
					item.name.toLowerCase().includes(search) ||
					item.cityName.toLowerCase().includes(search) ||
					item.addressLine.toLowerCase().includes(search))
			);
		})
	);

	function addLocation() {
		editor = {
			id: '',
			cityId: data.cities[0]?.id ?? '__new__',
			name: '',
			addressLine: '',
			postalCode: '',
			entryInstructions: '',
			notes: ''
		};
	}

	function editLocation(item: (typeof data.locations)[number]) {
		editor = {
			id: item.id,
			cityId: item.cityId,
			name: item.name,
			addressLine: item.addressLine,
			postalCode: item.postalCode,
			entryInstructions: item.entryInstructions ?? '',
			notes: item.notes ?? ''
		};
	}
</script>

<svelte:head><title>Locations · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Estate</p>
			<h1>Locations</h1>
			<p>Physical sites, their machines, and stock held locally for refills.</p>
		</div>
		<div class="page-header__actions">
			<button class="button button--primary" type="button" onclick={addLocation}>
				<Icon name="plus" size={16} /> Add location
			</button>
		</div>
	</header>

	{#if form?.message}
		<div class="form-alert" style="margin-bottom:16px">
			<Icon name="alert" size={17} />
			{form.message}
		</div>
	{:else if form?.success}
		<div class="form-alert form-alert--success" style="margin-bottom:16px">
			<Icon name="check" size={17} />
			{form.success}
		</div>
	{/if}

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} />
			<input
				bind:value={query}
				aria-label="Search locations"
				placeholder="Search locations or cities…"
			/>
		</div>
		<div class="toolbar__group">
			<select class="filter-select" bind:value={cityFilter} aria-label="Filter by city">
				<option value="all">All cities</option>
				{#each data.cities as city (city.id)}
					<option value={city.id}>{city.name}</option>
				{/each}
			</select>
		</div>
	</div>

	{#if filtered.length}
		<section class="location-grid">
			{#each filtered as item (item.id)}
				<article class="entity-card">
					<div class="entity-card__top">
						<span class="entity-card__icon"><Icon name="building" size={19} /></span>
						<div style="display:flex;gap:7px;align-items:center">
							{#if item.archivedAt}<StatusBadge label="Archived" tone="neutral" />{/if}
							<button
								class="icon-button"
								type="button"
								aria-label="Edit {item.name}"
								onclick={() => editLocation(item)}
							>
								<Icon name="settings" size={15} />
							</button>
						</div>
					</div>
					<h3>{item.name}</h3>
					<p class="entity-card__meta">{item.addressLine}, {item.postalCode} {item.cityName}</p>
					<div class="entity-card__stats">
						<div><span>Machines</span><strong>{item.machineCount}</strong></div>
						<div><span>Reserve</span><strong>{item.reserveUnits} units</strong></div>
						<div>
							<span>Stock at cost</span><strong
								>{formatMoney(item.reserveValue, data.settings.currencyCode)}</strong
							>
						</div>
						<div>
							<span>Low reserve</span>
							<strong style:color={item.lowReserveLines ? 'var(--amber)' : 'inherit'}>
								{item.lowReserveLines} line{item.lowReserveLines === 1 ? '' : 's'}
							</strong>
						</div>
					</div>
				</article>
			{/each}
		</section>
	{:else}
		<section class="panel">
			<div class="empty-state">
				<span class="empty-state__icon"><Icon name="location" /></span>
				<h3>No matching locations</h3>
				<p>Add the first physical site or change your search filters.</p>
				<button class="button button--primary" type="button" onclick={addLocation}
					>Add location</button
				>
			</div>
		</section>
	{/if}
</main>

{#if editor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="location-dialog-title">
			<form method="POST" action="?/save">
				<header class="modal__header">
					<h2 id="location-dialog-title">{editor.id ? 'Edit location' : 'Add location'}</h2>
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
							<span>Location name</span>
							<input
								name="name"
								bind:value={editor.name}
								placeholder="e.g. Mitte Tech Campus"
								required
							/>
						</label>
						<label>
							<span>City</span>
							<select name="cityId" bind:value={editor.cityId} required>
								{#each data.cities as city (city.id)}<option value={city.id}>{city.name}</option
									>{/each}
								<option value="__new__">+ Add another city</option>
							</select>
						</label>
						{#if editor.cityId === '__new__'}
							<label>
								<span>New city</span>
								<input name="cityName" placeholder="City name" required />
							</label>
							<label>
								<span>Country code</span>
								<input name="countryCode" value="DE" maxlength="2" required />
							</label>
						{/if}
						<label class="form-field--wide">
							<span>Street address</span>
							<input name="addressLine" bind:value={editor.addressLine} required />
						</label>
						<label>
							<span>Postal code</span>
							<input name="postalCode" bind:value={editor.postalCode} required />
						</label>
						<label>
							<span>Entry instructions</span>
							<input
								name="entryInstructions"
								bind:value={editor.entryInstructions}
								placeholder="Keys, reception, opening hours…"
							/>
						</label>
						<label class="form-field--wide">
							<span>Notes</span>
							<textarea
								name="notes"
								bind:value={editor.notes}
								placeholder="Useful context for the field team"></textarea>
						</label>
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
							{data.locations.find((item) => item.id === editor?.id)?.archivedAt
								? 'Restore'
								: 'Archive'}
						</button>
					{/if}
					<button class="button button--secondary" type="button" onclick={() => (editor = null)}
						>Cancel</button
					>
					<button class="button button--primary"
						>{editor.id ? 'Save changes' : 'Create location'}</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}
