<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Set up Vending Operations</title></svelte:head>

<main class="auth-page">
	<section class="auth-story" aria-label="Product introduction">
		<div class="brand-mark brand-mark--light"><Icon name="package" size={23} /></div>
		<div class="auth-story__content">
			<p class="eyebrow eyebrow--light">Vending operations, made visible</p>
			<h1>Know what needs attention before you load the van.</h1>
			<p>
				Track every location, verified stock count, refill and euro—without replacing your
				old-school machines.
			</p>
			<ul class="auth-benefits">
				<li><Icon name="check" size={17} /> Physical counts, clearly separated from estimates</li>
				<li><Icon name="check" size={17} /> Location reserve and machine stock in one view</li>
				<li><Icon name="check" size={17} /> Every action attributed to the employee</li>
			</ul>
		</div>
		<p class="auth-story__foot">Vending Operations · Built for field operations</p>
	</section>

	<section class="auth-panel">
		<div class="auth-card">
			<div class="mobile-brand">
				<span class="brand-mark"><Icon name="package" size={19} /></span> Vending Operations
			</div>
			<p class="eyebrow">First-time setup</p>
			<h2>Create the first employee</h2>
			<p class="auth-copy">This account can manage the operation and add the rest of your team.</p>

			<form
				method="POST"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
			>
				<label>
					<span>Full name</span>
					<input name="name" autocomplete="name" value={form?.name ?? ''} required />
				</label>
				<label>
					<span>Email address</span>
					<input
						name="email"
						type="email"
						autocomplete="email"
						value={form?.email ?? ''}
						required
					/>
				</label>
				<label>
					<span>Password</span>
					<input
						name="password"
						type="password"
						autocomplete="new-password"
						minlength="8"
						required
					/>
					<small>At least 8 characters</small>
				</label>

				{#if form?.message}<div class="form-alert" role="alert">
						<Icon name="alert" size={17} />
						{form.message}
					</div>{/if}

				<button class="button button--primary button--wide" disabled={submitting}>
					{submitting ? 'Creating workspace…' : 'Create workspace'}
					<Icon name="arrow-right" size={18} />
				</button>
			</form>
		</div>
	</section>
</main>
