<script lang="ts">
	import { page } from '$app/state';
	import Icon, { type IconName } from '$lib/components/Icon.svelte';
	import { initials } from '$lib/format';
	import type { LayoutData } from './$types';

	let {
		data,
		children
	}: {
		data: LayoutData;
		children: import('svelte').Snippet;
	} = $props();

	let menuOpen = $state(false);

	const navigation: { label: string; href: string; icon: IconName }[] = [
		{ label: 'Overview', href: '/', icon: 'trend' },
		{ label: 'Locations', href: '/locations', icon: 'location' },
		{ label: 'Machines', href: '/machines', icon: 'machine' },
		{ label: 'Inventory', href: '/inventory', icon: 'inventory' },
		{ label: 'Refill planner', href: '/refills', icon: 'refill' },
		{ label: 'Products', href: '/products', icon: 'products' },
		{ label: 'Employees', href: '/employees', icon: 'employees' },
		{ label: 'Audit log', href: '/audit', icon: 'audit' },
		{ label: 'Settings', href: '/settings', icon: 'settings' }
	];

	function isActive(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<div class="app-shell">
	<header class="mobile-bar">
		<a class="mobile-bar__brand" href="/" onclick={() => (menuOpen = false)}>
			<span class="brand-mark"><Icon name="package" size={17} /></span>
			{data.settings.businessName}
		</a>
		<button
			class="icon-button"
			type="button"
			aria-label="Open navigation"
			aria-expanded={menuOpen}
			onclick={() => (menuOpen = !menuOpen)}
		>
			<Icon name={menuOpen ? 'close' : 'menu'} size={20} />
		</button>
	</header>

	<button
		class:is-open={menuOpen}
		class="mobile-scrim"
		type="button"
		aria-label="Close navigation"
		onclick={() => (menuOpen = false)}
	></button>

	<aside class:is-open={menuOpen} class="sidebar">
		<a class="sidebar__brand" href="/" onclick={() => (menuOpen = false)}>
			<span class="brand-mark"><Icon name="package" size={19} /></span>
			{data.settings.businessName}
		</a>

		<p class="sidebar__section-label">Operations</p>
		<nav class="sidebar__nav" aria-label="Primary">
			{#each navigation as item (item.href)}
				<a
					href={item.href}
					class:is-active={isActive(item.href)}
					onclick={() => (menuOpen = false)}
				>
					<Icon name={item.icon} size={18} />
					{item.label}
				</a>
			{/each}
		</nav>

		<div class="sidebar__spacer"></div>
		<div class="sidebar__user">
			<span class="avatar">{initials(data.user.name)}</span>
			<div class="sidebar__user-copy">
				<strong>{data.user.name}</strong>
				<span>Full access</span>
			</div>
			<form method="POST" action="/logout">
				<button class="sidebar__signout" aria-label="Sign out" title="Sign out">
					<Icon name="sign-out" size={17} />
				</button>
			</form>
		</div>
	</aside>

	<div class="app-main">
		<header class="topbar">
			<div class="topbar__meta">
				<span><Icon name="calendar" size={15} /> {data.today}</span>
				<span><Icon name="clock" size={15} /> Manual counts</span>
			</div>
		</header>
		{@render children()}
	</div>
</div>
