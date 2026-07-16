<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDate, initials, relativeTime } from '$lib/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let query = $state('');
	let status = $state('all');
	let createOpen = $state(false);
	let passwordEditor = $state<{ id: string; name: string } | null>(null);
	let disableEditor = $state<{ id: string; name: string } | null>(null);
	const filtered = $derived(
		data.employees.filter((item) => {
			const search = query.trim().toLowerCase();
			return (
				(status === 'all' || (status === 'active' ? !item.banned : item.banned)) &&
				(!search ||
					item.name.toLowerCase().includes(search) ||
					item.email.toLowerCase().includes(search))
			);
		})
	);
	const activeCount = $derived(data.employees.filter((item) => !item.banned).length);
	const totalVisits = $derived(data.employees.reduce((sum, item) => sum + item.visitCount, 0));
</script>

<svelte:head><title>Employees · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Team & access</p>
			<h1>Employees</h1>
			<p>Everyone has the same operational permissions; attribution shows who did each action.</p>
		</div>
		<div class="page-header__actions">
			<button class="button button--primary" type="button" onclick={() => (createOpen = true)}
				><Icon name="plus" size={16} /> Add employee</button
			>
		</div>
	</header>

	{#if form && 'message' in form && form.message}<div class="form-alert" style="margin-bottom:16px">
			<Icon name="alert" size={17} />
			{form.message}
		</div>{:else if form && 'success' in form && form.success}<div
			class="form-alert form-alert--success"
			style="margin-bottom:16px"
		>
			<Icon name="check" size={17} />
			{form.success}
		</div>{/if}

	<div class="notice" style="margin-bottom:18px">
		<Icon name="employees" size={18} />
		<div>
			<strong>Equal access, individual accountability</strong>Any active employee can manage
			locations, inventory, machines, products and accounts. Every mutation derives the actor from
			the signed-in session and writes an audit event.
		</div>
	</div>

	<section class="metric-grid">
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--green"
					><Icon name="employees" size={19} /></span
				>
			</div>
			<p>Active employees</p>
			<strong>{activeCount}</strong><small
				>{data.employees.length - activeCount} disabled accounts retained for history</small
			>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--blue"
					><Icon name="clipboard" size={19} /></span
				>
			</div>
			<p>Attributed visits</p>
			<strong>{totalVisits}</strong><small>Completed service visits linked to accounts</small>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--plum"
					><Icon name="audit" size={19} /></span
				>
			</div>
			<p>Attributed changes</p>
			<strong>{data.employees.reduce((sum, item) => sum + item.actionCount, 0)}</strong><small
				>Append-only audit events by current employees</small
			>
		</article>
		<article class="metric-card">
			<div class="metric-card__top">
				<span class="metric-card__icon metric-card__icon--amber"
					><Icon name="settings" size={19} /></span
				>
			</div>
			<p>Permission model</p>
			<strong style="font-size:1.25rem">Full access</strong><small>For every active employee</small>
		</article>
	</section>

	<div class="toolbar">
		<div class="search-control">
			<Icon name="search" size={16} /><input
				bind:value={query}
				aria-label="Search employees"
				placeholder="Search name or email…"
			/>
		</div>
		<div class="toolbar__group">
			<select class="filter-select" bind:value={status} aria-label="Filter by status"
				><option value="all">All accounts</option><option value="active">Active</option><option
					value="disabled">Disabled</option
				></select
			>
		</div>
	</div>

	<section class="panel">
		<div class="panel__body panel__body--flush">
			<div class="table-wrap">
				<table class="data-table">
					<thead
						><tr
							><th>Employee</th><th>Status & access</th><th>Last activity</th><th>Field work</th><th
								>Joined</th
							><th></th></tr
						></thead
					>
					<tbody>
						{#each filtered as employee (employee.id)}
							<tr>
								<td
									><div style="display:flex;align-items:center;gap:10px">
										<span class="avatar">{initials(employee.name)}</span>
										<div>
											<span class="cell-primary"
												>{employee.name}{employee.id === data.user.id ? ' · You' : ''}</span
											><span class="cell-secondary">{employee.email}</span>
										</div>
									</div></td
								>
								<td
									>{#if employee.banned}<StatusBadge
											label="Disabled"
											tone="neutral"
										/>{:else}<StatusBadge label="Active" tone="success" />{/if}<span
										class="cell-secondary">Full operational access</span
									></td
								>
								<td
									><span class="cell-primary"
										>{relativeTime(employee.lastActivityAt, data.settings.timezone)}</span
									><span class="cell-secondary"
										>{employee.actionCount} audited action{employee.actionCount === 1
											? ''
											: 's'}</span
									></td
								>
								<td
									><span class="cell-primary"
										>{employee.visitCount} service visit{employee.visitCount === 1 ? '' : 's'}</span
									><span class="cell-secondary"
										>Last: {relativeTime(employee.lastVisitAt, data.settings.timezone)}</span
									></td
								>
								<td
									><span class="cell-primary"
										>{formatDate(employee.createdAt, data.settings.timezone)}</span
									></td
								>
								<td class="cell-actions"
									><div style="display:flex;justify-content:flex-end;gap:6px">
										<button
											class="button button--secondary button--small"
											type="button"
											onclick={() => (passwordEditor = { id: employee.id, name: employee.name })}
											>Set password</button
										>{#if employee.banned}<form method="POST" action="?/toggle">
												<input type="hidden" name="userId" value={employee.id} /><button
													class="button button--primary button--small">Enable</button
												>
											</form>{:else}<button
												class="button button--danger button--small"
												type="button"
												disabled={employee.id === data.user.id || activeCount <= 1}
												onclick={() => (disableEditor = { id: employee.id, name: employee.name })}
												>Disable</button
											>{/if}
									</div></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>
</main>

{#if createOpen}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="employee-dialog-title">
			<form method="POST" action="?/create">
				<header class="modal__header">
					<h2 id="employee-dialog-title">Add employee</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (createOpen = false)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<div class="form-grid">
						<label><span>Full name</span><input name="name" autocomplete="name" required /></label
						><label
							><span>Email address</span><input
								name="email"
								type="email"
								autocomplete="email"
								required
							/></label
						><label class="form-field--wide"
							><span>Temporary password</span><input
								name="password"
								type="password"
								minlength="8"
								autocomplete="new-password"
								required
							/><small
								>Share it securely. The password itself is never written to the audit log.</small
							></label
						>
						<div class="notice form-field--wide">
							<Icon name="employees" size={17} />
							<div>
								This account receives the same full operational permissions as every other employee.
							</div>
						</div>
					</div>
				</div>
				<footer class="modal__footer">
					<button
						class="button button--secondary"
						type="button"
						onclick={() => (createOpen = false)}>Cancel</button
					><button class="button button--primary">Create account</button>
				</footer>
			</form>
		</div>
	</div>
{/if}

{#if passwordEditor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="password-dialog-title">
			<form method="POST" action="?/setPassword">
				<header class="modal__header">
					<h2 id="password-dialog-title">Set temporary password</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (passwordEditor = null)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<input type="hidden" name="userId" value={passwordEditor.id} />
					<p style="color:var(--muted);font-size:.78rem">
						Set a new sign-in password for <strong>{passwordEditor.name}</strong>.
					</p>
					<label
						><span>New temporary password</span><input
							name="newPassword"
							type="password"
							minlength="8"
							autocomplete="new-password"
							required
						/><small
							>The action is audited, but the password value is not stored in the audit event.</small
						></label
					>
				</div>
				<footer class="modal__footer">
					<button
						class="button button--secondary"
						type="button"
						onclick={() => (passwordEditor = null)}>Cancel</button
					><button class="button button--primary">Set password</button>
				</footer>
			</form>
		</div>
	</div>
{/if}

{#if disableEditor}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="disable-dialog-title">
			<form method="POST" action="?/toggle">
				<header class="modal__header">
					<h2 id="disable-dialog-title">Disable {disableEditor.name}?</h2>
					<button
						class="icon-button"
						type="button"
						aria-label="Close"
						onclick={() => (disableEditor = null)}><Icon name="close" size={17} /></button
					>
				</header>
				<div class="modal__body">
					<input type="hidden" name="userId" value={disableEditor.id} />
					<div class="notice notice--warning">
						<Icon name="warning" size={18} />
						<div>
							The employee will be signed out and unable to log in. Their visits and audit
							attribution remain intact.
						</div>
					</div>
					<label style="margin-top:17px"
						><span>Reason</span><textarea
							name="reason"
							placeholder="Left the team, access temporarily paused…"></textarea></label
					>
				</div>
				<footer class="modal__footer">
					<button
						class="button button--secondary"
						type="button"
						onclick={() => (disableEditor = null)}>Cancel</button
					><button class="button button--danger">Disable account</button>
				</footer>
			</form>
		</div>
	</div>
{/if}
