<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { relativeTime, titleCase } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	type MachineEditor = {
		id: string;
		locationId: string;
		assetCode: string;
		name: string;
		manufacturer: string;
		model: string;
		positionNotes: string;
		condition: string;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let query = $state('');
	let locationFilter = $state('all');
	let conditionFilter = $state('all');
	let editor = $state<MachineEditor | null>(null);

	const filtered = $derived(
		data.machines.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(locationFilter === 'all' || item.locationId === locationFilter) &&
				(conditionFilter === 'all' || item.condition === conditionFilter) &&
				(!search ||
					item.name.toLowerCase().includes(search) ||
					item.assetCode.toLowerCase().includes(search) ||
					item.locationName.toLowerCase().includes(search))
			);
		})
	);

	function tone(condition: string): 'success' | 'warning' | 'danger' | 'neutral' {
		if (condition === 'operational') return 'success';
		if (condition === 'service_required') return 'warning';
		if (condition === 'out_of_order') return 'danger';
		return 'neutral';
	}

	function addMachine() {
		editor = {
			id: '',
			locationId: data.locations[0]?.id ?? '',
			assetCode: '',
			name: '',
			manufacturer: '',
			model: '',
			positionNotes: '',
			condition: 'operational'
		};
	}

	function editMachine(item: (typeof data.machines)[number]) {
		editor = {
			id: item.id,
			locationId: item.locationId,
			assetCode: item.assetCode,
			name: item.name,
			manufacturer: item.manufacturer ?? '',
			model: item.model ?? '',
			positionNotes: item.positionNotes ?? '',
			condition: item.condition
		};
	}
</script>

<svelte:head><title>Machines · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Estate</p>
			<h1>Machines</h1>
			<p>Passive assets tracked through employee inspections and physical stock counts.</p>
		</div>
		<div class="page-header__actions">
			<button
				class="button button--primary"
				type="button"
				onclick={addMachine}
				disabled={!data.locations.length}
			>
				<Icon name="plus" size={16} /> Add machine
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

	{#if !data.locations.length}
		<div class="notice notice--warning" style="margin-bottom:16px">
			<Icon name="warning" size={18} />
			<div>
				<strong>A location is required first</strong>Create a physical location before adding a
				machine.
			</div>
		</div>
	{/if}

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} />
			<input
				bind:value={query}
				aria-label="Search machines"
				placeholder="Search machine, asset code or location…"
			/>
		</div>
		<div class="toolbar__group">
			<select class="filter-select" bind:value={locationFilter} aria-label="Filter by location">
				<option value="all">All locations</option>
				{#each data.locations as location (location.id)}
					<option value={location.id}>{location.name}</option>
				{/each}
			</select>
			<select class="filter-select" bind:value={conditionFilter} aria-label="Filter by condition">
				<option value="all">All conditions</option>
				<option value="operational">Operational</option>
				<option value="service_required">Service required</option>
				<option value="out_of_order">Out of order</option>
				<option value="retired">Retired</option>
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
								<th>Machine</th>
								<th>Location</th>
								<th>Condition</th>
								<th>Verified fill</th>
								<th>Last refill</th>
								<th></th>
							</tr>
						</thead>
						<tbody>
							{#each filtered as item (item.id)}
								<tr>
									<td>
										<a class="cell-primary" href={`/machines/${item.id}`}>{item.name}</a>
										<span class="cell-secondary">{item.assetCode} · {item.slotCount} slots</span>
									</td>
									<td>
										<span class="cell-primary">{item.locationName}</span>
										<span class="cell-secondary">{item.cityName}</span>
									</td>
									<td>
										<StatusBadge label={titleCase(item.condition)} tone={tone(item.condition)} />
										{#if item.openIssueCount}<span class="cell-secondary"
												>{item.openIssueCount} open issue{item.openIssueCount === 1
													? ''
													: 's'}</span
											>{/if}
									</td>
									<td style="min-width:150px">
										<div style="display:flex;justify-content:space-between;margin-bottom:6px">
											<span class="cell-number">{item.current}/{item.target}</span>
											<span class="cell-secondary" style="margin:0">{item.fillPercent}%</span>
										</div>
										<div
											class:progress--danger={item.fillPercent <= 25}
											class:progress--warning={item.fillPercent > 25 && item.fillPercent <= 55}
											class="progress"
										>
											<span style:width={`${item.fillPercent}%`}></span>
										</div>
									</td>
									<td
										><span class="cell-primary"
											>{relativeTime(item.lastRefilledAt, data.settings.timezone)}</span
										>{#if item.lastRefilledBy}<span class="cell-secondary"
												>by {item.lastRefilledBy}</span
											>{/if}</td
									>
									<td class="cell-actions">
										<div style="display:flex;justify-content:flex-end;gap:6px">
											<button
												class="icon-button"
												type="button"
												aria-label="Edit {item.name}"
												onclick={() => editMachine(item)}
											>
												<Icon name="settings" size={15} />
											</button>
											<a class="button button--ghost button--small" href={`/machines/${item.id}`}
												>Open <Icon name="chevron-right" size={13} /></a
											>
										</div>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<div class="empty-state">
					<span class="empty-state__icon"><Icon name="machine" /></span>
					<h3>No matching machines</h3>
					<p>Add a machine or change your filters.</p>
					{#if data.locations.length}<button
							class="button button--primary"
							type="button"
							onclick={addMachine}>Add machine</button
						>{/if}
				</div>
			{/if}
		</div>
	</section>
</main>

{#if editor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="machine-dialog-title">
			<form method="POST" action="?/save">
				<header class="modal__header">
					<h2 id="machine-dialog-title">{editor.id ? 'Edit machine' : 'Add machine'}</h2>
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
						<label class="form-field--wide">
							<span>Physical location</span>
							<select name="locationId" bind:value={editor.locationId} required>
								{#each data.locations as location (location.id)}
									<option value={location.id}>{location.cityName} · {location.name}</option>
								{/each}
							</select>
						</label>
						<label>
							<span>Asset code</span>
							<input
								name="assetCode"
								bind:value={editor.assetCode}
								placeholder="BER-MT-03"
								required
							/>
						</label>
						<label>
							<span>Display name</span>
							<input
								name="name"
								bind:value={editor.name}
								placeholder="Third-floor snacks"
								required
							/>
						</label>
						<label>
							<span>Manufacturer</span>
							<input name="manufacturer" bind:value={editor.manufacturer} />
						</label>
						<label>
							<span>Model</span>
							<input name="model" bind:value={editor.model} />
						</label>
						<label class="form-field--wide">
							<span>Observed condition</span>
							<select name="condition" bind:value={editor.condition}>
								<option value="operational">Operational</option>
								<option value="service_required">Service required</option>
								<option value="out_of_order">Out of order</option>
								<option value="retired">Retired</option>
							</select>
						</label>
						<label class="form-field--wide">
							<span>Physical position</span>
							<textarea
								name="positionNotes"
								bind:value={editor.positionNotes}
								placeholder="Where employees can find the machine"></textarea>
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
							{data.machines.find((item) => item.id === editor?.id)?.archivedAt
								? 'Restore'
								: 'Archive'}
						</button>
					{/if}
					<button class="button button--secondary" type="button" onclick={() => (editor = null)}
						>Cancel</button
					>
					<button class="button button--primary"
						>{editor.id ? 'Save changes' : 'Create machine'}</button
					>
				</footer>
			</form>
		</div>
	</div>
{/if}
