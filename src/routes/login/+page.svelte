<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Sign in · Vending Operations</title></svelte:head>

<main class="auth-page">
	<section class="auth-story" aria-label="Product introduction">
		<div class="brand-mark brand-mark--light"><Icon name="package" size={23} /></div>
		<div class="auth-story__content">
			<p class="eyebrow eyebrow--light">Your operation at a glance</p>
			<h1>Refill with confidence. Account for every item.</h1>
			<p>
				Verified counts, practical estimates and a clear history for every machine your team
				services.
			</p>
			<div class="quote-card">
				<span class="quote-card__mark">“</span>
				<p>The morning view tells us exactly where to go and what to bring.</p>
				<small>Field operations</small>
			</div>
		</div>
		<p class="auth-story__foot">Vending Operations · Built for field operations</p>
	</section>

	<section class="auth-panel">
		<div class="auth-card">
			<div class="mobile-brand">
				<span class="brand-mark"><Icon name="package" size={19} /></span> Vending Operations
			</div>
			<p class="eyebrow">Welcome back</p>
			<h2>Sign in to your workspace</h2>
			<p class="auth-copy">Use the employee account created for you.</p>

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
					<input name="password" type="password" autocomplete="current-password" required />
				</label>

				{#if form?.message}<div class="form-alert" role="alert">
						<Icon name="alert" size={17} />
						{form.message}
					</div>{/if}

				<button class="button button--primary button--wide" disabled={submitting}>
					{submitting ? 'Signing in…' : 'Sign in'}
					<Icon name="arrow-right" size={18} />
				</button>
			</form>
			<p class="auth-help">Need access? Ask any team member to create an employee account.</p>
		</div>
	</section>
</main>
