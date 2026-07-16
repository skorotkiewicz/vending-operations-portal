import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { user } from './auth.schema';

export type MachineCondition = 'operational' | 'service_required' | 'out_of_order' | 'retired';
export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IssueState = 'open' | 'resolved';
export type VisitState = 'in_progress' | 'completed' | 'cancelled';
export type InventoryMovementType =
	| 'location_receipt'
	| 'location_adjustment'
	| 'machine_refill'
	| 'machine_removal'
	| 'machine_count_correction';

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
const uuid = () => crypto.randomUUID();

export const appSetting = sqliteTable('app_setting', {
	id: text('id').primaryKey().default('main'),
	businessName: text('business_name').notNull().default('Vending Operations'),
	currencyCode: text('currency_code').notNull().default('EUR'),
	timezone: text('timezone').notNull().default('Europe/Berlin'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
});

export const city = sqliteTable(
	'city',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		name: text('name').notNull(),
		countryCode: text('country_code').notNull().default('DE'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
		archivedAt: integer('archived_at', { mode: 'timestamp_ms' })
	},
	(table) => [
		uniqueIndex('city_name_country_unique').on(table.name, table.countryCode),
		check('city_name_not_empty', sql`length(trim(${table.name})) > 0`)
	]
);

export const location = sqliteTable(
	'location',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		cityId: text('city_id')
			.notNull()
			.references(() => city.id, { onDelete: 'restrict' }),
		name: text('name').notNull(),
		addressLine: text('address_line').notNull(),
		postalCode: text('postal_code').notNull(),
		entryInstructions: text('entry_instructions'),
		notes: text('notes'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
		archivedAt: integer('archived_at', { mode: 'timestamp_ms' })
	},
	(table) => [
		index('location_city_idx').on(table.cityId),
		uniqueIndex('location_city_name_unique').on(table.cityId, table.name),
		check('location_name_not_empty', sql`length(trim(${table.name})) > 0`)
	]
);

export const product = sqliteTable(
	'product',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		sku: text('sku').notNull(),
		name: text('name').notNull(),
		category: text('category').notNull().default('Snacks'),
		purchasePriceMinor: integer('purchase_price_minor').notNull(),
		defaultSalePriceMinor: integer('default_sale_price_minor').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
		archivedAt: integer('archived_at', { mode: 'timestamp_ms' })
	},
	(table) => [
		uniqueIndex('product_sku_unique').on(table.sku),
		index('product_category_idx').on(table.category),
		check('product_sku_not_empty', sql`length(trim(${table.sku})) > 0`),
		check('product_name_not_empty', sql`length(trim(${table.name})) > 0`),
		check('product_purchase_price_non_negative', sql`${table.purchasePriceMinor} >= 0`),
		check('product_sale_price_non_negative', sql`${table.defaultSalePriceMinor} >= 0`)
	]
);

export const machine = sqliteTable(
	'machine',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		locationId: text('location_id')
			.notNull()
			.references(() => location.id, { onDelete: 'restrict' }),
		assetCode: text('asset_code').notNull(),
		name: text('name').notNull(),
		manufacturer: text('manufacturer'),
		model: text('model'),
		positionNotes: text('position_notes'),
		condition: text('condition').$type<MachineCondition>().notNull().default('operational'),
		lastInspectedAt: integer('last_inspected_at', { mode: 'timestamp_ms' }),
		lastRefilledAt: integer('last_refilled_at', { mode: 'timestamp_ms' }),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
		archivedAt: integer('archived_at', { mode: 'timestamp_ms' })
	},
	(table) => [
		uniqueIndex('machine_asset_code_unique').on(table.assetCode),
		index('machine_location_idx').on(table.locationId),
		index('machine_condition_idx').on(table.condition),
		check('machine_asset_code_not_empty', sql`length(trim(${table.assetCode})) > 0`),
		check('machine_name_not_empty', sql`length(trim(${table.name})) > 0`),
		check(
			'machine_condition_valid',
			sql`${table.condition} in ('operational', 'service_required', 'out_of_order', 'retired')`
		)
	]
);

export const machineSlot = sqliteTable(
	'machine_slot',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		machineId: text('machine_id')
			.notNull()
			.references(() => machine.id, { onDelete: 'restrict' }),
		productId: text('product_id')
			.notNull()
			.references(() => product.id, { onDelete: 'restrict' }),
		code: text('code').notNull(),
		capacity: integer('capacity').notNull(),
		targetQuantity: integer('target_quantity').notNull(),
		refillThreshold: integer('refill_threshold').notNull(),
		salePriceOverrideMinor: integer('sale_price_override_minor'),
		lastVerifiedQuantity: integer('last_verified_quantity').notNull().default(0),
		lastVerifiedAt: integer('last_verified_at', { mode: 'timestamp_ms' }),
		lastVerifiedByUserId: text('last_verified_by_user_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
		archivedAt: integer('archived_at', { mode: 'timestamp_ms' })
	},
	(table) => [
		uniqueIndex('machine_slot_code_unique').on(table.machineId, table.code),
		index('machine_slot_product_idx').on(table.productId),
		check('machine_slot_capacity_positive', sql`${table.capacity} > 0`),
		check(
			'machine_slot_target_valid',
			sql`${table.targetQuantity} >= 0 and ${table.targetQuantity} <= ${table.capacity}`
		),
		check(
			'machine_slot_threshold_valid',
			sql`${table.refillThreshold} >= 0 and ${table.refillThreshold} <= ${table.capacity}`
		),
		check(
			'machine_slot_quantity_valid',
			sql`${table.lastVerifiedQuantity} >= 0 and ${table.lastVerifiedQuantity} <= ${table.capacity}`
		),
		check(
			'machine_slot_override_non_negative',
			sql`${table.salePriceOverrideMinor} is null or ${table.salePriceOverrideMinor} >= 0`
		)
	]
);

export const locationInventory = sqliteTable(
	'location_inventory',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		locationId: text('location_id')
			.notNull()
			.references(() => location.id, { onDelete: 'restrict' }),
		productId: text('product_id')
			.notNull()
			.references(() => product.id, { onDelete: 'restrict' }),
		quantity: integer('quantity').notNull().default(0),
		refillThreshold: integer('refill_threshold').notNull().default(0),
		lastVerifiedAt: integer('last_verified_at', { mode: 'timestamp_ms' }),
		lastVerifiedByUserId: text('last_verified_by_user_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(table) => [
		uniqueIndex('location_inventory_product_unique').on(table.locationId, table.productId),
		index('location_inventory_product_idx').on(table.productId),
		check('location_inventory_quantity_non_negative', sql`${table.quantity} >= 0`),
		check('location_inventory_threshold_non_negative', sql`${table.refillThreshold} >= 0`)
	]
);

export const serviceVisit = sqliteTable(
	'service_visit',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		machineId: text('machine_id')
			.notNull()
			.references(() => machine.id, { onDelete: 'restrict' }),
		performedByUserId: text('performed_by_user_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		performerNameSnapshot: text('performer_name_snapshot').notNull(),
		performerEmailSnapshot: text('performer_email_snapshot'),
		state: text('state').$type<VisitState>().notNull().default('completed'),
		startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
		completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
		conditionBefore: text('condition_before').$type<MachineCondition>().notNull(),
		conditionAfter: text('condition_after').$type<MachineCondition>().notNull(),
		cashCollectedMinor: integer('cash_collected_minor'),
		counterReadingBefore: integer('counter_reading_before'),
		counterReadingAfter: integer('counter_reading_after'),
		notes: text('notes'),
		idempotencyKey: text('idempotency_key').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(table) => [
		uniqueIndex('service_visit_idempotency_unique').on(table.idempotencyKey),
		index('service_visit_machine_completed_idx').on(table.machineId, table.completedAt),
		index('service_visit_employee_completed_idx').on(table.performedByUserId, table.completedAt),
		check(
			'service_visit_state_valid',
			sql`${table.state} in ('in_progress', 'completed', 'cancelled')`
		),
		check(
			'service_visit_cash_non_negative',
			sql`${table.cashCollectedMinor} is null or ${table.cashCollectedMinor} >= 0`
		)
	]
);

export const serviceVisitLine = sqliteTable(
	'service_visit_line',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		serviceVisitId: text('service_visit_id')
			.notNull()
			.references(() => serviceVisit.id, { onDelete: 'restrict' }),
		slotId: text('slot_id')
			.notNull()
			.references(() => machineSlot.id, { onDelete: 'restrict' }),
		productId: text('product_id').references(() => product.id, { onDelete: 'set null' }),
		productSkuSnapshot: text('product_sku_snapshot').notNull(),
		productNameSnapshot: text('product_name_snapshot').notNull(),
		previousVerifiedQuantity: integer('previous_verified_quantity').notNull(),
		sellableRemainingQuantity: integer('sellable_remaining_quantity').notNull(),
		removedQuantity: integer('removed_quantity').notNull(),
		refillQuantity: integer('refill_quantity').notNull(),
		resultingQuantity: integer('resulting_quantity').notNull(),
		inferredDispensedQuantity: integer('inferred_dispensed_quantity').notNull(),
		purchasePriceMinorSnapshot: integer('purchase_price_minor_snapshot').notNull(),
		salePriceMinorSnapshot: integer('sale_price_minor_snapshot').notNull(),
		estimatedRevenueMinor: integer('estimated_revenue_minor').notNull(),
		estimatedCostMinor: integer('estimated_cost_minor').notNull(),
		estimatedGrossProfitMinor: integer('estimated_gross_profit_minor').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(table) => [
		uniqueIndex('service_visit_line_slot_unique').on(table.serviceVisitId, table.slotId),
		index('service_visit_line_product_idx').on(table.productId),
		check(
			'service_visit_line_quantities_non_negative',
			sql`${table.previousVerifiedQuantity} >= 0 and ${table.sellableRemainingQuantity} >= 0 and ${table.removedQuantity} >= 0 and ${table.refillQuantity} >= 0 and ${table.resultingQuantity} >= 0 and ${table.inferredDispensedQuantity} >= 0`
		),
		check(
			'service_visit_line_prices_non_negative',
			sql`${table.purchasePriceMinorSnapshot} >= 0 and ${table.salePriceMinorSnapshot} >= 0 and ${table.estimatedRevenueMinor} >= 0 and ${table.estimatedCostMinor} >= 0`
		)
	]
);

export const inventoryMovement = sqliteTable(
	'inventory_movement',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		productId: text('product_id')
			.notNull()
			.references(() => product.id, { onDelete: 'restrict' }),
		locationId: text('location_id').references(() => location.id, { onDelete: 'restrict' }),
		machineId: text('machine_id').references(() => machine.id, { onDelete: 'restrict' }),
		slotId: text('slot_id').references(() => machineSlot.id, { onDelete: 'restrict' }),
		serviceVisitId: text('service_visit_id').references(() => serviceVisit.id, {
			onDelete: 'restrict'
		}),
		type: text('type').$type<InventoryMovementType>().notNull(),
		quantityDelta: integer('quantity_delta').notNull(),
		reason: text('reason').notNull(),
		actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
		actorNameSnapshot: text('actor_name_snapshot').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(table) => [
		index('inventory_movement_location_created_idx').on(table.locationId, table.createdAt),
		index('inventory_movement_machine_created_idx').on(table.machineId, table.createdAt),
		index('inventory_movement_product_created_idx').on(table.productId, table.createdAt),
		check('inventory_movement_non_zero', sql`${table.quantityDelta} <> 0`)
	]
);

export const machineIssue = sqliteTable(
	'machine_issue',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		machineId: text('machine_id')
			.notNull()
			.references(() => machine.id, { onDelete: 'restrict' }),
		serviceVisitId: text('service_visit_id').references(() => serviceVisit.id, {
			onDelete: 'set null'
		}),
		severity: text('severity').$type<IssueSeverity>().notNull().default('medium'),
		description: text('description').notNull(),
		state: text('state').$type<IssueState>().notNull().default('open'),
		reportedByUserId: text('reported_by_user_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		reporterNameSnapshot: text('reporter_name_snapshot').notNull(),
		reportedAt: integer('reported_at', { mode: 'timestamp_ms' }).notNull().default(now),
		resolvedByUserId: text('resolved_by_user_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		resolverNameSnapshot: text('resolver_name_snapshot'),
		resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }),
		resolutionNote: text('resolution_note')
	},
	(table) => [
		index('machine_issue_machine_state_idx').on(table.machineId, table.state),
		index('machine_issue_state_severity_idx').on(table.state, table.severity),
		check('machine_issue_description_not_empty', sql`length(trim(${table.description})) > 0`),
		check(
			'machine_issue_severity_valid',
			sql`${table.severity} in ('low', 'medium', 'high', 'critical')`
		),
		check('machine_issue_state_valid', sql`${table.state} in ('open', 'resolved')`)
	]
);

export const auditEvent = sqliteTable(
	'audit_event',
	{
		id: text('id').primaryKey().$defaultFn(uuid),
		occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull().default(now),
		actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
		actorNameSnapshot: text('actor_name_snapshot').notNull(),
		actorEmailSnapshot: text('actor_email_snapshot'),
		action: text('action').notNull(),
		entityType: text('entity_type').notNull(),
		entityId: text('entity_id').notNull(),
		summary: text('summary').notNull(),
		beforeJson: text('before_json'),
		afterJson: text('after_json'),
		metadataJson: text('metadata_json'),
		locationId: text('location_id').references(() => location.id, { onDelete: 'set null' }),
		machineId: text('machine_id').references(() => machine.id, { onDelete: 'set null' })
	},
	(table) => [
		index('audit_event_occurred_idx').on(table.occurredAt),
		index('audit_event_actor_occurred_idx').on(table.actorUserId, table.occurredAt),
		index('audit_event_entity_occurred_idx').on(table.entityType, table.entityId, table.occurredAt),
		index('audit_event_location_occurred_idx').on(table.locationId, table.occurredAt),
		index('audit_event_machine_occurred_idx').on(table.machineId, table.occurredAt)
	]
);

export * from './auth.schema';
