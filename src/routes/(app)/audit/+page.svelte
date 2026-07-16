<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDateTime, initials, titleCase } from '$lib/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let query = $state('');
	let employee = $state('all');
	let entityType = $state('all');
	let action = $state('all');
	let location = $state('all');
	let dateFrom = $state('');
	let dateTo = $state('');
	let page = $state(1);
	const pageSize = 100;
	function initialMachineFilter() {
		return data.initialMachine;
	}
	let machine = $state(initialMachineFilter());
	let expanded = $state<string | null>(null);

	function businessDate(value: Date | string | number) {
		const parts = new Intl.DateTimeFormat('en-GB', {
			timeZone: data.settings.timezone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit'
		}).formatToParts(new Date(value));
		const part = (type: Intl.DateTimeFormatPartTypes) =>
			parts.find((item) => item.type === type)?.value ?? '';
		return `${part('year')}-${part('month')}-${part('day')}`;
	}

	const entityTypes = $derived([...new Set(data.events.map((item) => item.entityType))].sort());
	const actions = $derived([...new Set(data.events.map((item) => item.action))].sort());
	const filtered = $derived(
		data.events.filter((item) => {
			const search = query.trim().toLowerCase();
			const eventDate = businessDate(item.occurredAt);
			return (
				(employee === 'all' || item.actorUserId === employee) &&
				(entityType === 'all' || item.entityType === entityType) &&
				(action === 'all' || item.action === action) &&
				(location === 'all' || item.locationId === location) &&
				(machine === 'all' || item.machineId === machine) &&
				(!dateFrom || eventDate >= dateFrom) &&
				(!dateTo || eventDate <= dateTo) &&
				(!search ||
					item.summary.toLowerCase().includes(search) ||
					item.actorNameSnapshot.toLowerCase().includes(search) ||
					(item.actorEmailSnapshot ?? '').toLowerCase().includes(search) ||
					item.entityId.toLowerCase().includes(search))
			);
		})
	);
	const pageCount = $derived(Math.max(1, Math.ceil(filtered.length / pageSize)));
	const visibleEvents = $derived(filtered.slice((page - 1) * pageSize, page * pageSize));
	$effect(() => {
		if (page > pageCount) page = pageCount;
	});

	function prettyJson(value: string | null) {
		if (!value) return '—';
		try {
			return JSON.stringify(JSON.parse(value), null, 2);
		} catch {
			return value;
		}
	}

	function entityHref(type: string, id: string, machineId: string | null) {
		if (type === 'machine') return `/machines/${id}`;
		if (type === 'machine_slot' || type === 'machine_issue' || type === 'service_visit') {
			return machineId ? `/machines/${machineId}` : null;
		}
		if (type === 'location') return '/locations';
		if (type === 'product') return '/products';
		if (type === 'employee') return '/employees';
		if (type === 'location_inventory') return '/inventory';
		return null;
	}
</script>

<svelte:head><title>Audit log · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Accountability</p>
			<h1>Audit log</h1>
			<p>Append-only history of who changed operational state, when, and what values changed.</p>
		</div>
	</header>

	<div class="notice" style="margin-bottom:18px">
		<Icon name="audit" size={18} />
		<div>
			<strong>Immutable operational record</strong>Audit events have no edit or delete controls.
			Database triggers reject update and delete attempts, while actor and timestamp are derived
			server-side.
		</div>
	</div>

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} /><input
				bind:value={query}
				aria-label="Search audit log"
				placeholder="Search summary, actor or entity ID…"
			/>
		</div>
		<span class="cell-secondary">{filtered.length} of {data.events.length} events</span>
	</div>
	<div class="toolbar" style="justify-content:flex-start;flex-wrap:wrap">
		<select class="filter-select" bind:value={employee} aria-label="Filter by employee"
			><option value="all">All employees</option>{#each data.employees as item (item.id)}<option
					value={item.id}>{item.name}</option
				>{/each}</select
		>
		<select class="filter-select" bind:value={entityType} aria-label="Filter by entity"
			><option value="all">All entity types</option>{#each entityTypes as item (item)}<option
					value={item}>{titleCase(item)}</option
				>{/each}</select
		>
		<select class="filter-select" bind:value={action} aria-label="Filter by action"
			><option value="all">All actions</option>{#each actions as item (item)}<option value={item}
					>{titleCase(item)}</option
				>{/each}</select
		>
		<select class="filter-select" bind:value={location} aria-label="Filter by location"
			><option value="all">All locations</option>{#each data.locations as item (item.id)}<option
					value={item.id}>{item.cityName} · {item.name}</option
				>{/each}</select
		>
		<select class="filter-select" bind:value={machine} aria-label="Filter by machine"
			><option value="all">All machines</option>{#each data.machines as item (item.id)}<option
					value={item.id}>{item.assetCode} · {item.name}</option
				>{/each}</select
		>
		<label class="filter-select" style="display:flex;align-items:center;gap:6px">
			<span>From</span><input type="date" bind:value={dateFrom} aria-label="Audit start date" />
		</label>
		<label class="filter-select" style="display:flex;align-items:center;gap:6px">
			<span>To</span><input type="date" bind:value={dateTo} aria-label="Audit end date" />
		</label>
		{#if employee !== 'all' || entityType !== 'all' || action !== 'all' || location !== 'all' || machine !== 'all' || dateFrom || dateTo}<button
				class="button button--ghost button--small"
				type="button"
				onclick={() => {
					employee = 'all';
					entityType = 'all';
					action = 'all';
					location = 'all';
					machine = 'all';
					dateFrom = '';
					dateTo = '';
					page = 1;
				}}>Clear filters</button
			>{/if}
	</div>

	<section class="panel">
		<div class="panel__body panel__body--flush">
			{#if filtered.length}
				<div class="table-wrap">
					<table class="data-table">
						<thead
							><tr
								><th>Time</th><th>Employee</th><th>Action</th><th>Change</th><th>Context</th><th
								></th></tr
							></thead
						>
						<tbody>
							{#each visibleEvents as event (event.id)}
								<tr>
									<td
										><span class="cell-primary"
											>{formatDateTime(event.occurredAt, data.settings.timezone)}</span
										><span class="cell-secondary">Server recorded</span></td
									>
									<td
										><div style="display:flex;align-items:center;gap:9px">
											<span class="avatar" style="width:30px;height:30px"
												>{initials(event.actorNameSnapshot)}</span
											>
											<div>
												<span class="cell-primary">{event.actorNameSnapshot}</span><span
													class="cell-secondary"
													>{event.actorEmailSnapshot ?? 'Historical / system actor'}</span
												>
											</div>
										</div></td
									>
									<td
										><StatusBadge
											label={titleCase(event.action)}
											tone={event.action.includes('archive') || event.action.includes('disable')
												? 'warning'
												: 'info'}
											dot={false}
										/><span class="cell-secondary"
											>{titleCase(event.entityType)} · {event.entityId.slice(0, 12)}</span
										></td
									>
									<td style="max-width:380px"><span class="cell-primary">{event.summary}</span></td>
									<td
										>{#if event.locationId}<span class="cell-primary"
												>{data.locations.find((item) => item.id === event.locationId)?.name ??
													'Former location'}</span
											>{/if}{#if event.machineId}<span class="cell-secondary"
												>{data.machines.find((item) => item.id === event.machineId)?.name ??
													'Former machine'}</span
											>{/if}{#if !event.locationId && !event.machineId}<span class="cell-secondary"
												>Business-wide</span
											>{/if}</td
									>
									<td class="cell-actions"
										><div style="display:flex;justify-content:flex-end;gap:5px">
											{#if entityHref(event.entityType, event.entityId, event.machineId)}<a
													class="icon-button"
													aria-label="Open affected entity"
													href={entityHref(event.entityType, event.entityId, event.machineId) ??
														'#'}><Icon name="arrow-right" size={14} /></a
												>{/if}<button
												class="button button--secondary button--small"
												type="button"
												onclick={() => (expanded = expanded === event.id ? null : event.id)}
												>{expanded === event.id ? 'Hide' : 'Details'}</button
											>
										</div></td
									>
								</tr>
								{#if expanded === event.id}
									<tr
										><td colspan="6" style="padding:0"
											><div class="audit-detail">
												<div>
													<p class="eyebrow">Metadata</p>
													<p class="cell-secondary">Event ID<br />{event.id}</p>
													<p class="cell-secondary">Entity ID<br />{event.entityId}</p>
													{#if event.metadataJson}<pre class="audit-json">{prettyJson(
																event.metadataJson
															)}</pre>{/if}
												</div>
												<div class="content-grid content-grid--even">
													<div>
														<p class="eyebrow">Before</p>
														<pre class="audit-json">{prettyJson(event.beforeJson)}</pre>
													</div>
													<div>
														<p class="eyebrow">After</p>
														<pre class="audit-json">{prettyJson(event.afterJson)}</pre>
													</div>
												</div>
											</div></td
										></tr
									>
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			{:else}<div class="empty-state">
					<span class="empty-state__icon"><Icon name="audit" /></span>
					<h3>No matching audit events</h3>
					<p>Change or clear the filters to see the immutable activity history.</p>
				</div>{/if}
		</div>
		{#if filtered.length > pageSize}
			<footer class="panel__footer">
				<span>Page {page} of {pageCount} · {filtered.length} matching events</span>
				<div style="display:flex;gap:7px">
					<button
						class="button button--secondary button--small"
						type="button"
						disabled={page <= 1}
						onclick={() => (page -= 1)}>Previous</button
					>
					<button
						class="button button--secondary button--small"
						type="button"
						disabled={page >= pageCount}
						onclick={() => (page += 1)}>Next</button
					>
				</div>
			</footer>
		{/if}
	</section>
</main>
