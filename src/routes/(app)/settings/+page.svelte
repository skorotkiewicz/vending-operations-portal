<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head><title>Settings · {data.settings.businessName}</title></svelte:head>

<main class="page-wrap">
	<header class="page-header">
		<div>
			<p class="eyebrow">Workspace</p>
			<h1>Business settings</h1>
			<p>Shared display preferences for all employees and operational reports.</p>
		</div>
	</header>

	{#if form?.message}<div class="form-alert" style="margin-bottom:16px">
			<Icon name="alert" size={17} />
			{form.message}
		</div>{:else if form?.success}<div
			class="form-alert form-alert--success"
			style="margin-bottom:16px"
		>
			<Icon name="check" size={17} />
			{form.success}
		</div>{/if}

	<div class="content-grid">
		<section class="panel">
			<header class="panel__header">
				<div>
					<h2>Workspace identity</h2>
					<p>Used in navigation, page titles and money formatting</p>
				</div>
			</header>
			<form method="POST">
				<div class="panel__body">
					<div class="form-grid">
						<label class="form-field--wide"
							><span>Business name</span><input
								name="businessName"
								value={data.settings.businessName}
								required
							/></label
						>
						<label
							><span>Currency code</span><input
								name="currencyCode"
								value={data.settings.currencyCode}
								maxlength="3"
								pattern="[A-Za-z][A-Za-z][A-Za-z]"
								required
							/><small>ISO 4217, for example EUR or GBP</small></label
						>
						<label
							><span>Operational timezone</span><input
								name="timezone"
								value={data.settings.timezone}
								list="timezones"
								required
							/><datalist id="timezones"
								><option value="Europe/Berlin"></option><option value="Europe/London"
								></option><option value="Europe/Paris"></option><option value="Europe/Warsaw"
								></option><option value="Europe/Prague"></option></datalist
							><small>IANA timezone used for dates and field activity</small></label
						>
					</div>
				</div>
				<footer class="panel__footer" style="justify-content:flex-end">
					<button class="button button--primary"
						><Icon name="check" size={15} /> Save settings</button
					>
				</footer>
			</form>
		</section>

		<aside class="content-stack">
			<div class="notice">
				<Icon name="employees" size={18} />
				<div>
					<strong>Equal permissions apply here too</strong>Any active employee can edit these
					settings. The change is attributed to the signed-in account in the audit log.
				</div>
			</div>
			<div class="notice notice--warning">
				<Icon name="cash" size={18} />
				<div>
					<strong>Currency changes do not convert money</strong>Existing integer price values will
					be displayed in the new currency; update this only when configuring a new deployment.
				</div>
			</div>
		</aside>
	</div>
</main>
